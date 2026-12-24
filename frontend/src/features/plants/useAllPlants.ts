import { useEffect } from "react";

import { usePlants } from "../../api/plants";

/** All plants (in a location, if given), to choose from: every page of them, one after another.
 * `loading` until the last is there. */
export function useAllPlants(locationId: number | null = null) {
  const query = usePlants({ locationId });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  return {
    query,
    all: query.data?.pages.flatMap((page) => page.items) ?? [],
    loading: query.isPending || hasNextPage,
  };
}
