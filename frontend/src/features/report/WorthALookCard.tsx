import { Anchor, List, Paper, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useWorthALook } from "../../api/findings";
import { ErrorAlert } from "../../components/ErrorAlert";
import { useCanEdit } from "../../lib/useCanEdit";
import { findingTitle } from "../findings/findingText";

/**
 * Worth a look: the plants whose data suggests a change, the most important first, each
 * linking to its page, where "What its data shows" says what to try. For Gardeners and
 * Admins, who can act on it; not shown when there's nothing to look at.
 */
export function WorthALookCard() {
  const { t } = useTranslation();
  const canEdit = useCanEdit();
  const found = useWorthALook(canEdit);
  if (!canEdit || found.isPending) {
    return null;
  }
  if (!found.data) {
    return <ErrorAlert error={found.error} />;
  }
  const { items, count } = found.data;
  if (count === 0) {
    return null;
  }
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("report.worthALook.title")}
        </Title>
        <Text size="sm" c="dimmed">
          {t("report.worthALook.intro", { count })}
        </Text>
        <List size="sm" spacing={4}>
          {items.map((plant) => (
            <List.Item key={plant.plant_id}>
              <Anchor component={Link} to={`/plants/${String(plant.plant_id)}`} fz="sm">
                {plant.nickname}
              </Anchor>
              {": "}
              {plant.findings
                .map((code) => findingTitle(code, t))
                .filter((title): title is string => title !== null)
                .join(", ")}
            </List.Item>
          ))}
        </List>
        {count > items.length && (
          <Text size="sm" c="dimmed">
            {t("report.worthALook.more", { count: count - items.length })}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
