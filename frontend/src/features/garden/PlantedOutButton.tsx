import { Button } from "@mantine/core";
import { IconShovel } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { PlantedOutDialog } from "./PlantedOutDialog";

/** **Planted out**: asks the day, and where it went. */
export function PlantedOutButton({ plantId, name }: { plantId: number; name: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="xs"
        variant="light"
        leftSection={<IconShovel size={14} />}
        aria-label={t("plantingOut.plantedOutLabel", { name })}
        onClick={() => {
          setOpen(true);
        }}
        style={{ flexShrink: 0 }}
      >
        {t("plantingOut.plantedOut")}
      </Button>
      {open && (
        <PlantedOutDialog
          plantId={plantId}
          plantName={name}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
