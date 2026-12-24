import { Button, Menu, Stack, Text } from "@mantine/core";
import { IconPencil, IconQrcode } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";

import { useHumidityEstimate, useLocation } from "../../api/places";
import { PageHeader } from "../../components/PageHeader";
import { FullPageLoader } from "../../components/FullPageLoader";
import { useCanEdit } from "../../lib/useCanEdit";
import { useUnits } from "../../lib/useUnits";
import { useAreas } from "../../lib/useAreas";
import { LocationPlants } from "../plants/LocationPlants";
import { LocationKindBadge } from "./LocationKindBadge";
import { describeConditions } from "./describe";
import { LightCard } from "./LightCard";
import { PlaceNotFound } from "./PlaceNotFound";
import { useSiteHome } from "./useSiteHome";

export function LocationPage() {
  const { t, i18n } = useTranslation();
  const areas = useAreas();
  const params = useParams();
  const found = useLocation(Number(params.siteId), Number(params.locationId));
  const canEdit = useCanEdit();
  const units = useUnits();
  const siteHome = useSiteHome(Number(params.siteId));
  const estimate = useHumidityEstimate(found.data).data;

  if (found.isPending) {
    return <FullPageLoader />;
  }
  if (!found.site || !found.data) {
    return <PlaceNotFound query={found} title={t("places.locationNotFound")} />;
  }
  const { site, data: location } = found;
  const path = `/places/${String(site.id)}/locations/${String(location.id)}`;
  const conditions = describeConditions(location, t, units, i18n.language);

  return (
    <Stack gap="lg">
      <PageHeader
        title={location.name}
        back={{ to: siteHome, label: site.name }}
        badge={<LocationKindBadge kind={location.kind} />}
        subtitle={
          <>
            {conditions.length > 0 && (
              <Text size="sm" c="dimmed">
                {conditions.join(" · ")}
              </Text>
            )}
            {estimate != null && (
              <Text size="sm" c="dimmed">
                {t("places.humidityEstimate", { percent: estimate })}
                {location.humidity && ` ${t("places.humiditySettingWins")}`}
              </Text>
            )}
          </>
        }
        action={
          canEdit && (
            <Button
              component={Link}
              to={`${path}/edit`}
              variant="default"
              leftSection={<IconPencil size={16} />}
            >
              {t("common.edit")}
            </Button>
          )
        }
        menu={
          areas.collection && (
            <Menu.Item
              component={Link}
              to={`/plants/labels?location=${String(location.id)}`}
              leftSection={<IconQrcode size={16} />}
            >
              {t("labels.printQrHere")}
            </Menu.Item>
          )
        }
      />

      <LightCard site={site} location={location} />

      <LocationPlants location={location} />
    </Stack>
  );
}
