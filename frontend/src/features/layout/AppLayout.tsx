import {
  AppShell,
  Button,
  Container,
  Group,
  List,
  Menu,
  Modal,
  Stack,
  Text,
  UnstyledButton,
} from "@mantine/core";
import {
  IconBook,
  IconChartLine,
  IconPlaneDeparture,
  IconChecklist,
  IconDeviceMobileDown,
  IconInfoCircle,
  IconLogout,
  IconMapPin,
  IconPlant2,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import { useMediaQuery } from "@mantine/hooks";
import { type ComponentType, useMemo, useState } from "react";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useNavigate } from "react-router";

import { useMe, useSignOut } from "../../api/accounts";
import { useKeptCare } from "../../api/keptCare";
import { useErrorMessage } from "../../api/useErrorMessage";
import { Logo } from "../../components/Logo";
import { PageBarContext } from "../../components/pageBar";
import { PersonAvatar } from "../../components/PersonAvatar";
import { useInstall } from "../../lib/useInstall";
import { useOnScreenKeyboard } from "../../lib/useOnScreenKeyboard";
import { CareDetailsHost } from "../care/CareDetailsHost";
import { NotSentNotice } from "../notSent/NotSentNotice";
import { OfflineBanner } from "./OfflineBanner";
import { SignOutQuestion } from "./SignOutQuestion";
import { PageTransition } from "./PageTransition";

interface Destination {
  to: string;
  label: "nav.home" | "nav.plants" | "nav.places" | "nav.guide";
  icon: ComponentType<{ size?: number; stroke?: number }>;
}

/** The main pages: always one tap away. */
const DESTINATIONS: Destination[] = [
  { to: "/", label: "nav.home", icon: IconChecklist },
  { to: "/plants", label: "nav.plants", icon: IconPlant2 },
  { to: "/places", label: "nav.places", icon: IconMapPin },
  { to: "/guide", label: "nav.guide", icon: IconBook },
];

// The tab bar's height. Mantine adds the space for the iPhone's home indicator below it.
const TAB_BAR_HEIGHT = "4rem";

/** The frame around every page for signed-in people: the header with the main pages (on wide
 * screens) and the account menu, and a tab bar with the main pages on phones. */
export function AppLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const me = useMe().data;
  const errorMessage = useErrorMessage();
  const signOut = useSignOut(() => navigate("/sign-in", { replace: true }));
  const kept = useKeptCare().length;
  const [asking, setAsking] = useState(false);
  const name = me?.display_name || me?.email || "";
  const { method: installMethod, install } = useInstall();
  const [iosHelp, setIosHelp] = useState(false);
  // Mantine's "sm" breakpoint. Phones (and narrow windows) get the tab bar.
  const wide = useMediaQuery("(min-width: 48em)", false, { getInitialValueInEffect: false });
  // While an iPhone's keyboard is open, the tab bar would float above it: hide it then.
  const keyboard = useOnScreenKeyboard();
  // On phones, a sub-page draws its way back, title and menu in the top bar (PageHeader).
  const [barTarget, setBarTarget] = useState<HTMLElement | null>(null);
  const [subPage, setSubPage] = useState(false);
  const pageBar = useMemo(() => ({ target: barTarget, setActive: setSubPage }), [barTarget]);

  function handleSignOut() {
    setAsking(false);
    signOut.mutate(undefined, {
      onError: (error) => notifications.show({ color: "red", message: errorMessage(error) }),
    });
  }

  return (
    <AppShell
      header={{ height: 60 }}
      footer={{ height: TAB_BAR_HEIGHT, collapsed: wide || keyboard }}
      padding="md"
    >
      <AppShell.Header>
        {!wide && subPage && <div ref={setBarTarget} className="sunfleck-page-bar" />}
        <Group
          h="100%"
          px="md"
          justify="space-between"
          wrap="nowrap"
          display={!wide && subPage ? "none" : undefined}
        >
          <Group gap="lg" wrap="nowrap">
            <Text
              component={Link}
              to="/"
              fw={800}
              fz="lg"
              c="var(--mantine-color-text)"
              td="none"
              style={{ display: "flex", alignItems: "center", gap: 6, letterSpacing: "-0.01em" }}
            >
              <Logo size={26} />
              {t("app.name")}
            </Text>
            {wide && <HeaderNavigation />}
          </Group>
          <Group gap="xs" wrap="nowrap">
            {/* The word, not only the gear: in the usability test, people looked for Settings
                in their profile, Today, the care guide and Plants first. */}
            <Button
              component={Link}
              to="/settings"
              variant="subtle"
              color="gray"
              radius="xl"
              px="xs"
              leftSection={<IconSettings size={20} />}
            >
              {t("nav.settings")}
            </Button>
            <Menu position="bottom-end" width={200}>
              <Menu.Target>
                {/* The name shown (on wider screens) is part of the button's name, as people
                  using voice control say what they see. */}
                <UnstyledButton aria-label={t("nav.accountMenu", { name })}>
                  <Group gap="xs">
                    <PersonAvatar url={me?.avatar_url} />
                    <Text size="sm" visibleFrom="xs">
                      {name}
                    </Text>
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  component={Link}
                  to="/settings/profile"
                  leftSection={<IconUser size={16} />}
                >
                  {t("nav.profile")}
                </Menu.Item>
                <Menu.Item component={Link} to="/settings" leftSection={<IconSettings size={16} />}>
                  {t("nav.settings")}
                </Menu.Item>
                <Menu.Item
                  component={Link}
                  to="/plants/looking-back"
                  leftSection={<IconChartLine size={16} />}
                >
                  {t("report.title")}
                </Menu.Item>
                <Menu.Item
                  component={Link}
                  to="/away"
                  leftSection={<IconPlaneDeparture size={16} />}
                >
                  {t("away.title")}
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item component={Link} to="/about" leftSection={<IconInfoCircle size={16} />}>
                  {t("nav.about")}
                </Menu.Item>
                {installMethod && (
                  <Menu.Item
                    leftSection={<IconDeviceMobileDown size={16} />}
                    onClick={() => {
                      if (installMethod === "ios") {
                        setIosHelp(true);
                      } else {
                        void install();
                      }
                    }}
                  >
                    {t("nav.install")}
                  </Menu.Item>
                )}
                <Menu.Item
                  leftSection={<IconLogout size={16} />}
                  onClick={() => {
                    if (kept > 0) setAsking(true);
                    else handleSignOut();
                  }}
                >
                  {t("nav.signOut")}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>
      <SignOutQuestion
        kept={asking ? kept : 0}
        onSignOut={handleSignOut}
        onClose={() => {
          setAsking(false);
        }}
      />
      <Modal
        opened={iosHelp}
        onClose={() => {
          setIosHelp(false);
        }}
        title={t("install.title")}
      >
        <Stack gap="sm">
          <Text size="sm">{t("install.iosIntro")}</Text>
          <List type="ordered" size="sm">
            <List.Item>{t("install.iosShare")}</List.Item>
            <List.Item>{t("install.iosAdd")}</List.Item>
          </List>
          <Group justify="flex-end">
            <Button
              onClick={() => {
                setIosHelp(false);
              }}
            >
              {t("install.done")}
            </Button>
          </Group>
        </Stack>
      </Modal>
      {/* Mantine leaves the home indicator's space out of the room it keeps for the tab bar. */}
      <AppShell.Main
        style={{
          paddingBottom:
            "calc(var(--app-shell-footer-offset, 0rem) + var(--app-shell-padding) + env(safe-area-inset-bottom))",
        }}
      >
        <Container size="md" px={0}>
          <OfflineBanner />
          <NotSentNotice />
          <PageBarContext.Provider value={pageBar}>
            <PageTransition />
          </PageBarContext.Provider>
        </Container>
        <CareDetailsHost />
      </AppShell.Main>
      {!wide && (
        <AppShell.Footer>
          <TabBar />
        </AppShell.Footer>
      )}
    </AppShell>
  );
}

/** The main pages in the header, on wide screens. */
function HeaderNavigation() {
  const { t } = useTranslation();
  return (
    <Group component="nav" aria-label={t("nav.main")} gap={4} wrap="nowrap">
      {DESTINATIONS.map(({ to, label }) => (
        <Button
          key={to}
          component={NavLink}
          to={to}
          end={to === "/"}
          variant="subtle"
          size="sm"
          // NavLink marks the current page with aria-current="page" (styled in global.css).
          className="sunfleck-nav-link"
        >
          {t(label)}
        </Button>
      ))}
    </Group>
  );
}

/** The main pages as a tab bar at the bottom, on phones: in reach of the thumb. */
function TabBar() {
  const { t } = useTranslation();
  return (
    <Group component="nav" aria-label={t("nav.main")} h="4rem" gap={0} grow wrap="nowrap">
      {DESTINATIONS.map(({ to, label, icon: Icon }) => (
        <UnstyledButton
          key={to}
          component={NavLink}
          to={to}
          end={to === "/"}
          className="sunfleck-tab"
          h="100%"
        >
          <Stack gap={2} align="center" justify="center" h="100%">
            <span className="sunfleck-tab-icon">
              <Icon size={24} stroke={1.75} />
            </span>
            <Text size="xs" fw={500}>
              {t(label)}
            </Text>
          </Stack>
        </UnstyledButton>
      ))}
    </Group>
  );
}
