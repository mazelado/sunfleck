import { Alert, Anchor } from "@mantine/core";
import { IconInfoCircle } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Today } from "../../api/today";
import { MilestonesNote } from "../milestones/MilestonesNote";
import { PatternWarnings } from "./PatternWarnings";

/** Notes about plants that can wait until today's care is done. */
export function PlantNotes({ today }: { today: Today }) {
  const { t } = useTranslation();
  const { unscheduled_plants: unscheduled, unscheduled_plant_id: plantId } = today;
  return (
    <>
      {(["drying_out", "still_here"] as const).map((kind) => (
        <PatternWarnings
          key={kind}
          kind={kind}
          warnings={today.warnings.filter((warning) => warning.kind === kind)}
        />
      ))}
      <MilestonesNote />
      {unscheduled > 0 && (
        <Alert variant="light" icon={<IconInfoCircle />}>
          {t("today.unscheduled", { count: unscheduled })}{" "}
          {/* Straight to the plant when there's one, else to the list of them. */}
          <Anchor
            component={Link}
            to={plantId === null ? "/plants?needs_routine=true" : `/plants/${String(plantId)}`}
            inherit
            underline="always"
          >
            {t("today.unscheduledAction", { count: unscheduled })}
          </Anchor>
        </Alert>
      )}
    </>
  );
}
