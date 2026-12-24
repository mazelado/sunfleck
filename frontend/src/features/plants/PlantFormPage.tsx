import { useTranslation } from "react-i18next";
import { Navigate, useParams, useSearchParams } from "react-router";

import { usePlant } from "../../api/plants";
import { useSites } from "../../api/places";
import { useWishlist } from "../../api/wishlist";
import { FullPageLoader } from "../../components/FullPageLoader";
import { PageLoadError } from "../../components/PageLoadError";
import { useCanEdit } from "../../lib/useCanEdit";
import { PlantForm } from "./PlantForm";

/**
 * Add a plant (`/plants/new`, optionally `?location=<id>`, or `?wish=<id>` for one from the
 * wishlist) or edit one (`/plants/:id/edit`).
 */
export function PlantFormPage() {
  const { t } = useTranslation();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const plantId = params.plantId ? Number(params.plantId) : null;
  const wishId =
    plantId === null && searchParams.get("wish") ? Number(searchParams.get("wish")) : null;
  const plant = usePlant(plantId);
  const sites = useSites();
  const wishlist = useWishlist(wishId !== null);
  const canEdit = useCanEdit();

  if (!canEdit) {
    return <Navigate to={plantId ? `/plants/${String(plantId)}` : "/plants"} replace />;
  }
  if (
    sites.isPending ||
    (plantId !== null && plant.isPending) ||
    (wishId !== null && wishlist.isPending)
  ) {
    return <FullPageLoader />;
  }
  // Never the form without its rooms or its wish: saving it would take the plant out of its room.
  const failed = [plantId !== null && plant, sites, wishId !== null && wishlist].find(
    (query) => query && !query.data,
  );
  if (failed || !sites.data) {
    return (
      <PageLoadError
        title={plantId !== null ? t("plants.editPlant") : t("plants.newPlant")}
        back={
          plant.data
            ? { to: `/plants/${String(plantId)}`, label: plant.data.nickname }
            : { to: "/plants", label: t("plants.title") }
        }
        query={failed || sites}
      />
    );
  }
  return (
    <PlantForm
      sites={sites.data}
      plant={plantId !== null ? plant.data : undefined}
      // Gone if someone else got it meanwhile: then it's an ordinary new plant.
      wish={wishlist.data?.find((each) => each.id === wishId)}
    />
  );
}
