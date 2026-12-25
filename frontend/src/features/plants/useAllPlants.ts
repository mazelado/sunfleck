import { useEffect } from "react";

import { usePlants } from "../../api/plants";

/** All plants (in a location, if given), to choose from: every page of them, one after another.
 * `loading` until the last is there, or one can't be: then it stops, and `query.refetch` (Try
 * again) goes on. Nothing is asked for until `enabled`. */
export function useAllPlants(locationId: number | null = null, enabled = true) {
  const query = usePlants({ locationId: locationId ?? undefined }, enabled);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = query;
  const more = enabled && hasNextPage && !isFetchNextPageError;
  useEffect(() => {
    if (more && !isFetchingNextPage) void fetchNextPage();
  }, [more, isFetchingNextPage, fetchNextPage]);
  return {
    query,
    all: query.data?.pages.flatMap((page) => page.items) ?? [],
    loading: query.isPending || more,
  };
}
