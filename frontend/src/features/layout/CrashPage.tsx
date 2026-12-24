import { Anchor, Button, Stack, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { AuthCard } from "../../components/AuthCard";

/** Instead of a page that broke: what to do, rather than a technical message. */
export function CrashPage() {
  const { t } = useTranslation();
  return (
    <AuthCard title={t("crash.title")}>
      <Stack gap="md" align="flex-start">
        <Text>{t("crash.help")}</Text>
        <Button
          onClick={() => {
            window.location.reload();
          }}
        >
          {t("crash.reload")}
        </Button>
        {/* Not a router link: it loads the app afresh. */}
        <Anchor href="/">{t("notFound.home")}</Anchor>
      </Stack>
    </AuthCard>
  );
}
