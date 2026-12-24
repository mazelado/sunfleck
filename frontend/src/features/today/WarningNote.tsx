import { Alert, Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { IconAlertTriangle, IconHelpCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { type EarlyWarning, usePutWarningAside } from "../../api/today";

/**
 * An early warning about a plant on Today, from patterns in its care (the Uvularia content
 * review in docs/): it keeps drying out, or nothing has been logged for it in a long while.
 */
export function WarningNote({ warning }: { warning: EarlyWarning }) {
  const { t } = useTranslation();
  const putAside = usePutWarningAside();
  const { plant, kind } = warning;
  if (kind !== "drying_out" && kind !== "still_here") return null;
  const page = `/plants/${String(plant.id)}`;
  const dryingOut = kind === "drying_out";
  return (
    <Alert
      variant="light"
      color={dryingOut ? "yellow" : "gray"}
      icon={dryingOut ? <IconAlertTriangle /> : <IconHelpCircle />}
    >
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {dryingOut
            ? t("warnings.dryingOut.title", { plant: plant.nickname })
            : t("warnings.stillHere.title", { plant: plant.nickname })}
        </Text>
        <Text size="sm">
          {dryingOut
            ? t("warnings.dryingOut.body")
            : t("warnings.stillHere.body", { count: warning.days ?? 0 })}
        </Text>
        <Group gap="md" mt={4}>
          {dryingOut ? (
            <Anchor
              component={Link}
              to={`${page}#repotting`}
              size="sm"
              className="sunfleck-text-button"
            >
              {t("warnings.dryingOut.whenToRepot")}
            </Anchor>
          ) : (
            <>
              <Anchor component={Link} to={page} size="sm" className="sunfleck-text-button">
                {t("warnings.stillHere.logCare")}
              </Anchor>
              <Anchor
                component={Link}
                to={`${page}/edit`}
                size="sm"
                className="sunfleck-text-button"
              >
                {t("warnings.stillHere.changeStatus")}
              </Anchor>
            </>
          )}
          {warning.can_put_aside && (
            <Button
              variant="subtle"
              size="compact-sm"
              loading={putAside.isPending}
              onClick={() => {
                putAside.mutate({ plantId: plant.id, kind });
              }}
              aria-label={t("warnings.notNowFor", { plant: plant.nickname })}
            >
              {t("warnings.notNow")}
            </Button>
          )}
        </Group>
      </Stack>
    </Alert>
  );
}
