import { Group, Menu, Text, UnstyledButton } from "@mantine/core";
import {
  IconChartLine,
  IconDeviceMobileDown,
  IconInfoCircle,
  IconLogout,
  IconPlaneDeparture,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";

import { useMe, useSignOut } from "../../api/accounts";
import { useKeptCare } from "../../api/keptCare";
import { useErrorMessage } from "../../api/useErrorMessage";
import { PersonAvatar } from "../../components/PersonAvatar";
import { useInstall } from "../../lib/useInstall";
import { IosInstallHelp } from "./IosInstallHelp";
import { SignOutQuestion } from "./SignOutQuestion";

/** The account menu in the header: profile, settings, the other pages, installing, signing out. */
export function AccountMenu() {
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

  function handleSignOut() {
    setAsking(false);
    signOut.mutate(undefined, {
      onError: (error) => notifications.show({ color: "red", message: errorMessage(error) }),
    });
  }

  return (
    <>
      <Menu position="bottom-end" width={200}>
        <Menu.Target>
          {/* The name shown (on wider screens) is part of the button's name, as people
            using voice control say what they see. */}
          <UnstyledButton
            className="sunfleck-text-button"
            aria-label={t("nav.accountMenu", { name })}
          >
            <Group gap="xs">
              <PersonAvatar url={me?.avatar_url} />
              <Text size="sm" visibleFrom="xs">
                {name}
              </Text>
            </Group>
          </UnstyledButton>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item component={Link} to="/settings/profile" leftSection={<IconUser size={16} />}>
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
          <Menu.Item component={Link} to="/away" leftSection={<IconPlaneDeparture size={16} />}>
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
      <SignOutQuestion
        kept={asking ? kept : 0}
        onSignOut={handleSignOut}
        onClose={() => {
          setAsking(false);
        }}
      />
      <IosInstallHelp
        opened={iosHelp}
        onClose={() => {
          setIosHelp(false);
        }}
      />
    </>
  );
}
