import { Grid, rem, Stack } from "@mantine/core";
import { useElementSize, useMediaQuery } from "@mantine/hooks";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";

import { type Photo, usePlant } from "../../api/plants";
import { ErrorAlert } from "../../components/ErrorAlert";
import { PageHeader } from "../../components/PageHeader";
import { useCanEdit } from "../../lib/useCanEdit";
import { useAreas } from "../../lib/useAreas";
import { CareCard } from "../care/CareCard";
import { PlantTimeline } from "../care/PlantTimeline";
import { PlantFlowering } from "../flowering/PlantFlowering";
import { FindingsCard } from "../findings/FindingsCard";
import { PlantHarvests } from "../garden/PlantHarvests";
import { PlantSowing } from "../garden/PlantSowing";
import { SensorsCard } from "../sensors/SensorsCard";
import { PlantMilestones } from "../milestones/PlantMilestones";
import { FirstWeeksCard } from "./FirstWeeksCard";
import { LightCard } from "./LightCard";
import { LookBackOffer } from "./LookBackOffer";
import { PhotoViewer } from "./PhotoViewer";
import { PlantAbout } from "./PlantAbout";
import { PlantConversations } from "./PlantConversations";
import { PlantHeader } from "./PlantHeader";
import { PlantPhotos } from "./PlantPhotos";
import { PlantSafety } from "./PlantSafety";
import { PlantSkeleton } from "./PlantSkeleton";

/**
 * A plant: on phones one column (its care first, so what's due is on the
 * first screen, then whether it's toxic; what there is to know about it last); on
 * wider screens its photo, name and About stay in view on the left while the rest scrolls.
 */
export function PlantPage() {
  const { t } = useTranslation();
  const plantId = Number(useParams().plantId);
  const plant = usePlant(plantId);
  const canEdit = useCanEdit();
  const areas = useAreas();
  // Mantine's "md" breakpoint.
  const wide = useMediaQuery("(min-width: 62em)", false, { getInitialValueInEffect: false });
  // Photos open from the header, the gallery or the history.
  const [openPhoto, setOpenPhoto] = useState<Photo | null>(null);
  // Whether it opens on choosing the part to show (after adding it).
  const [cropOnOpen, setCropOnOpen] = useState(false);
  const open = (photo: Photo, crop = false) => {
    setCropOnOpen(crop);
    setOpenPhoto(photo);
  };

  // On wide screens, how tall the left column is: see .sunfleck-sticky.
  const { ref: column, height } = useElementSize();

  if (plant.isPending) {
    return <PlantSkeleton />;
  }
  if (!plant.data) {
    return (
      <Stack gap="lg">
        <PageHeader
          title={t("plants.notShown")}
          back={{ to: "/plants", label: t("plants.title") }}
        />
        <ErrorAlert error={plant.error} />
      </Stack>
    );
  }
  const { data } = plant;

  const identity = (
    <>
      <PlantHeader plant={data} canEdit={canEdit} wide={wide} onOpenPhoto={open} />
      <LookBackOffer plant={data} />
    </>
  );
  const safety = <PlantSafety plant={data} canEdit={canEdit} />;
  const more = (
    <>
      <FirstWeeksCard plant={data} canEdit={canEdit} />
      <FindingsCard plant={data} />
      <PlantConversations plantId={data.id} plantName={data.nickname} canEdit={canEdit} />
      <LightCard plant={data} />
      <SensorsCard plantId={data.id} plantName={data.nickname} canEdit={canEdit} />
      <PlantPhotos
        plant={data}
        canEdit={canEdit}
        onOpen={open}
        onCrop={(photo) => {
          open(photo, true);
        }}
      />
      <PlantFlowering plant={data} />
      <PlantMilestones plant={data} />
      <PlantTimeline plantId={data.id} canEdit={canEdit} onOpenPhoto={open} />
      {areas.garden && <PlantSowing plant={data} />}
      {areas.garden && <PlantHarvests plant={data} />}
    </>
  );

  return (
    <>
      {wide ? (
        <Grid gap="lg">
          <Grid.Col span={5}>
            <Stack
              ref={column}
              gap="lg"
              className="sunfleck-sticky"
              style={{ "--sunfleck-sticky-height": rem(height) }}
            >
              {identity}
              {safety}
              <PlantAbout plant={data} canEdit={canEdit} />
            </Stack>
          </Grid.Col>
          <Grid.Col span={7}>
            <Stack gap="lg">
              <CareCard plant={data} />
              {more}
            </Stack>
          </Grid.Col>
        </Grid>
      ) : (
        <Stack gap="lg">
          {identity}
          <CareCard plant={data} />
          {safety}
          {more}
          <PlantAbout plant={data} canEdit={canEdit} />
        </Stack>
      )}
      {openPhoto && (
        <PhotoViewer
          key={openPhoto.id}
          photo={openPhoto}
          plantName={data.nickname}
          isCover={data.cover_photo?.id === openPhoto.id}
          canEdit={canEdit}
          startCropping={cropOnOpen}
          onClose={() => {
            setOpenPhoto(null);
          }}
        />
      )}
    </>
  );
}
