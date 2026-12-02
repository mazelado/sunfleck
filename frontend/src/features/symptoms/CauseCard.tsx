import { Card, List, Stack, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";

import type { SymptomCause } from "../../api/symptoms";
import { useUnits } from "../../lib/useUnits";
import { signalText } from "./signalText";
import { causeTitle, causeTodo } from "./symptomWords";

/** A likely cause: what in the plant's data points to it, and what to do. */
export function CauseCard({ cause, plantName }: { cause: SymptomCause; plantName: string }) {
  const { t, i18n } = useTranslation();
  const units = useUnits();
  const todo = causeTodo(cause.key, t, plantName);
  return (
    <Card withBorder>
      <Stack gap="xs">
        <Title order={3} fz="h5">
          {causeTitle(cause.key, t)}
        </Title>
        {cause.signals.length > 0 && (
          <Stack gap={2}>
            <Text size="sm" fw={500}>
              {t("symptomGuide.pointsToIt", { plant: plantName })}
            </Text>
            <List size="sm" spacing={2}>
              {cause.signals.map((signal) => (
                <List.Item key={signal.code}>
                  {signalText(signal, t, units, i18n.language)}
                </List.Item>
              ))}
            </List>
          </Stack>
        )}
        {todo && (
          <Text size="sm">
            <Text span fw={500} inherit>
              {t("symptomGuide.whatToDo")}
            </Text>{" "}
            {todo}
          </Text>
        )}
      </Stack>
    </Card>
  );
}
