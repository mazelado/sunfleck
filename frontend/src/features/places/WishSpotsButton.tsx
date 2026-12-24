import { Anchor, Loader } from "@mantine/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useWishSpots } from "../../api/places";
import { Dialog } from "../../components/Dialog";
import { LoadError } from "../../components/LoadError";
import { SpotList } from "./SpotList";

/** "Where it would do well", for a wish with a species: the spots that suit it, before buying
 * it. */
export function WishSpotsButton({ wishId, name }: { wishId: number; name: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const spots = useWishSpots(wishId, open);
  return (
    <>
      <Anchor
        component="button"
        type="button"
        ta="start"
        size="sm"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t("spots.wishLink")}
      </Anchor>
      {open && (
        <Dialog
          closeOnClickOutside
          onClose={() => {
            setOpen(false);
          }}
          title={t("spots.wishTitle", { name })}
        >
          <LoadError query={spots} />
          {spots.isPending && <Loader role="status" aria-label={t("common.loading")} mx="auto" />}
          {spots.data && <SpotList data={spots.data} />}
        </Dialog>
      )}
    </>
  );
}
