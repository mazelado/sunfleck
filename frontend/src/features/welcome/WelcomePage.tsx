import { useState } from "react";
import { Navigate } from "react-router";

import { type Me, useMe } from "../../api/accounts";
import { type Site, useSites } from "../../api/places";
import { FullPageLoader } from "../../components/FullPageLoader";
import { LoadError } from "../../components/LoadError";
import { useCanEdit } from "../../lib/useCanEdit";
import { focusHeading } from "../../lib/usePageHeadingFocus";
import { GrowStep } from "./GrowStep";
import { PlaceStep } from "./PlaceStep";
import { PlantSteps } from "./PlantSteps";
import { type Room, RoomStep } from "./RoomStep";

/**
 * The first-run flow (`/welcome`): for an Admin of a household without a place, what it grows
 * (which turns on Garden and Collection); then a place, a room with its window, and a first
 * plant, one question per screen. Each step is saved as it's done, so leaving loses nothing;
 * coming back starts at the first step not done yet.
 */
export function WelcomePage() {
  const sites = useSites();
  const me = useMe().data;
  const canEdit = useCanEdit();
  // Starts from what's there now: an older list could ask for a place that's been added since.
  const [started, setStarted] = useState(false);
  if (!started && sites.data && me && !sites.isFetching) setStarted(true);
  if (!canEdit) {
    return <Navigate to="/" replace />;
  }
  if (!started || !me) {
    return sites.isError ? <LoadError query={sites} /> : <FullPageLoader />;
  }
  return <WelcomeFlow sites={sites.data ?? []} me={me} />;
}

type Step = "grow" | "place" | "room" | "plant";

/** What's made so far. `here`: in this flow, so going back can change it. */
interface Made {
  site?: Site;
  siteHere?: boolean;
  room?: Room;
  roomHere?: boolean;
}

/** What the household has already: its first place, and its first room or spot with its window. */
function alreadyMade(sites: Site[]): Made {
  const site = sites.find((each) => each.locations.length > 0) ?? sites[0];
  const location = site?.locations[0];
  const light = location?.light_sources.find((each) => each.kind === "window") ?? null;
  return { site, room: location && { location, light } };
}

function WelcomeFlow({ sites, me }: { sites: Site[]; me: Me }) {
  const [made, setMade] = useState(() => alreadyMade(sites));
  // Only Admins choose the parts of the app; in a new household, it's the first question.
  const isAdmin = me.role === "admin" && me.household !== null;
  const [step, setStep] = useState<Step>(() => {
    if (!made.site) return isAdmin ? "grow" : "place";
    return made.room ? "plant" : "room";
  });
  // Counted for an Admin who comes back too, so the steps don't change number.
  const first = isAdmin ? 2 : 1;
  const steps = first + 3;
  const go = (next: Step) => {
    setStep(next);
    // The address stays the same, so this says there's a new question.
    setTimeout(focusHeading);
  };
  const back = (to: Step, possible: boolean | undefined) =>
    possible
      ? () => {
          go(to);
        }
      : undefined;

  if (step === "grow" && me.household) {
    return (
      <GrowStep
        household={me.household}
        step={1}
        of={steps}
        onDone={() => {
          go("place");
        }}
      />
    );
  }
  if (step === "room" && made.site) {
    return (
      <RoomStep
        site={made.site}
        room={made.room}
        step={first + 1}
        of={steps}
        // Only what was made in this flow is changed by it.
        onBack={back("place", made.siteHere)}
        onDone={(room) => {
          setMade({ ...made, room, roomHere: true });
          go("plant");
        }}
      />
    );
  }
  if (step === "plant" && made.room) {
    return (
      <PlantSteps
        location={made.room.location}
        light={made.room.light}
        step={first + 2}
        of={steps}
        onBack={back("room", made.roomHere)}
      />
    );
  }
  return (
    <PlaceStep
      site={made.site}
      step={first}
      of={steps}
      onBack={back("grow", isAdmin)}
      onDone={(site) => {
        setMade({ ...made, site, siteHere: true });
        go("room");
      }}
    />
  );
}
