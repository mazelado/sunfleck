import { Paper, Stack, Switch, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import { type Me, useUpdateHousehold } from "../../api/accounts";
import { ErrorAlert } from "../../components/ErrorAlert";

type Household = NonNullable<Me["household"]>;

/** Whether Sunfleck learns from how much water is given, for Admins. Saves at once. */
export function HouseholdLearning({ household }: { household: Household }) {
  const { t } = useTranslation();
  const update = useUpdateHousehold();
  return (
    <Paper withBorder radius="lg" p="lg">
      <Stack gap="sm">
        <Title order={2} fz="h4">
          {t("householdLearning.title")}
        </Title>
        <ErrorAlert error={update.error} />
        <Switch
          label={t("householdLearning.waterAmounts")}
          description={t("householdLearning.waterAmountsHelp")}
          checked={household.learn_water_amounts}
          disabled={update.isPending}
          onChange={(event) => {
            update.mutate({ learn_water_amounts: event.currentTarget.checked });
          }}
        />
      </Stack>
    </Paper>
  );
}
