import { CareEventDialog } from "./CareEventDialog";
import { closeCareDetails, useOpenCareDetails } from "./careDetails";
import { SoilCheckDialog } from "./SoilCheckDialog";

/** The dialog for care just logged (its details, or how the soil was), opened from its confirmation: once, in the app's layout. */
export function CareDetailsHost() {
  const open = useOpenCareDetails();
  if (!open) return null;
  if ("events" in open) {
    return <SoilCheckDialog events={open.events} names={open.names} onClose={closeCareDetails} />;
  }
  return (
    <CareEventDialog
      key={open.event.id}
      plantId={open.plantId}
      event={open.event}
      justDone
      onClose={closeCareDetails}
    />
  );
}
