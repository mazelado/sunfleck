import type { QueryClient } from "@tanstack/react-query";

import { startMe } from "../../api/accounts";
import { startQuery } from "../../api/client";
import { hardeningOffQuery, seedsQuery } from "../../api/garden";
import { milestonesQuery, NOTE_DAYS } from "../../api/milestones";
import { sitesQuery } from "../../api/places";
import { startPlants } from "../../api/plants";
import { todayQuery } from "../../api/today";

/**
 * Start the requests Today makes, as navigation to it starts, rather than one layer at a time
 * as the page and then its cards are drawn. They wait for who is signed in (already on its way,
 * see RequireAuth's loader), so nothing is asked for before setup or sign-in, and the cards
 * that depend on a setting are asked for only when the page would show them.
 */
export function startToday(queryClient: QueryClient) {
  void startMe(queryClient).then((me) => {
    if (!me) return;
    startQuery(queryClient, todayQuery());
    startQuery(queryClient, sitesQuery);
    // Today counts the plants, to know when a household is new.
    void startPlants(queryClient, {});
    // As MilestonesNote, GardenNote and HardeningOffCard decide.
    if (me.milestones) startQuery(queryClient, milestonesQuery(NOTE_DAYS));
    if (me.household?.garden) {
      startQuery(queryClient, seedsQuery);
      startQuery(queryClient, hardeningOffQuery);
    }
  });
}
