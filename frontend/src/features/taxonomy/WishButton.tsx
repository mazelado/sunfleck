import { Anchor, Button, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconHeart } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Species } from "../../api/taxonomy";
import { useSaveWish, useWishlist } from "../../api/wishlist";
import { ErrorAlert } from "../../components/ErrorAlert";
import { sentenceCase } from "../../lib/text";

/** Puts a species on the wishlist; says so, with a link, once it's there. */
export function WishButton({ species }: { species: Species }) {
  const { t } = useTranslation();
  const wishlist = useWishlist();
  const saveWish = useSaveWish();
  if (wishlist.data?.some((wish) => wish.species?.id === species.id)) {
    return (
      <Text size="sm">
        <Anchor component={Link} to="/plants/wishlist" inherit>
          {t("wishlist.onWishlist")}
        </Anchor>
      </Text>
    );
  }
  const name = species.common_name ? sentenceCase(species.common_name) : species.scientific_name;
  return (
    <>
      <Button
        variant="light"
        leftSection={<IconHeart size={16} />}
        loading={saveWish.isPending}
        disabled={wishlist.isPending}
        style={{ alignSelf: "flex-start" }}
        onClick={() => {
          saveWish.mutate(
            { body: { name, taxon_id: species.id, link: "", notes: "" } },
            {
              onSuccess: () => {
                notifications.show({ message: t("wishlist.added", { name }) });
              },
            },
          );
        }}
      >
        {t("wishlist.addToWishlist")}
      </Button>
      <ErrorAlert error={saveWish.error} />
    </>
  );
}
