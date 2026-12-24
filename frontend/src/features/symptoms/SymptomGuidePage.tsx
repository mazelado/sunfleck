import { Chip, Container, Group, Loader, Stack, Text } from "@mantine/core";
import { useReducedMotion } from "@mantine/hooks";
import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useSearchParams } from "react-router";

import { usePlant } from "../../api/plants";
import { useSymptomGuide } from "../../api/symptoms";
import { LoadError } from "../../components/LoadError";
import { PageLoadError } from "../../components/PageLoadError";
import { PageHeader } from "../../components/PageHeader";
import { useCanEdit } from "../../lib/useCanEdit";
import { DiagnosePlant } from "../plants/DiagnosePlant";
import { PlantSkeleton } from "../plants/PlantSkeleton";
import { SymptomResult } from "./SymptomResult";
import { symptomName } from "./symptomWords";

/**
 * What's wrong? Pick what you see on the plant, and see its likely causes, ranked by the
 * plant's own data, with the facts behind each and what to do (the Uvularia plan, B5). The
 * symptom chosen is in the address, so it can be shared.
 */
export function SymptomGuidePage() {
  const { t } = useTranslation();
  const plantId = Number(useParams().plantId);
  const [params, setParams] = useSearchParams();
  const symptom = params.get("symptom");
  const plant = usePlant(plantId);
  // The list on its own, so it stays while the causes of a symptom load, or can't.
  const list = useSymptomGuide(plantId, null);
  const guide = useSymptomGuide(plantId, symptom);
  const canEdit = useCanEdit();
  const labelId = useId();
  const reducedMotion = useReducedMotion();
  const result = useRef<HTMLDivElement>(null);
  // A tap chose the symptom, rather than the arrow keys, which choose one at each step.
  const tapped = useRef(false);
  const ranked = guide.data?.ranking?.symptom;
  // The result is below every symptom, off a phone's screen: bring it into view after a tap.
  useEffect(() => {
    if (!tapped.current || !result.current || ranked !== symptom) return;
    tapped.current = false;
    if (result.current.getBoundingClientRect().top > window.innerHeight / 2) {
      result.current.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  }, [ranked, symptom, reducedMotion]);

  if (plant.isPending || list.isPending) return <PlantSkeleton />;
  if (!plant.data) {
    return (
      <PageLoadError
        title={t("plants.notShown")}
        back={{ to: "/plants", label: t("plants.title") }}
        query={plant}
      />
    );
  }
  const name = plant.data.nickname;
  if (!list.data) {
    return (
      <PageLoadError
        title={t("symptomGuide.title", { plant: name })}
        back={{ to: `/plants/${String(plantId)}`, label: name }}
        query={list}
      />
    );
  }
  // Not the causes of the symptom chosen before, while these load.
  const ranking = ranked === symptom ? guide.data?.ranking : null;

  return (
    <Container size="reading" px={0}>
      <Stack gap="lg">
        <PageHeader
          title={t("symptomGuide.title", { plant: name })}
          back={{ to: `/plants/${String(plantId)}`, label: name }}
        />
        <Stack gap="xs">
          <Text id={labelId}>{t("symptomGuide.intro", { plant: name })}</Text>
          <Chip.Group
            multiple={false}
            value={symptom}
            onChange={(value) => {
              setParams({ symptom: value }, { replace: true, preventScrollReset: true });
            }}
          >
            <Group
              gap="xs"
              role="radiogroup"
              aria-labelledby={labelId}
              onPointerDown={() => {
                tapped.current = true;
              }}
              onKeyDown={() => {
                tapped.current = false;
              }}
            >
              {list.data.symptoms.map((key) => (
                <Chip key={key} name={labelId} value={key} variant="outline">
                  {symptomName(key, t)}
                </Chip>
              ))}
            </Group>
          </Chip.Group>
        </Stack>
        {symptom && guide.isFetching && !ranking && (
          <Loader size="sm" role="status" aria-label={t("common.loading")} />
        )}
        {symptom && <LoadError query={guide} />}
        {ranking && (
          <div ref={result}>
            <SymptomResult ranking={ranking} plantName={name} />
          </div>
        )}
        <Text size="xs" c="dimmed">
          {t("symptomGuide.sources")}
        </Text>
        {canEdit && <DiagnosePlant plantId={plantId} plantName={name} />}
      </Stack>
    </Container>
  );
}
