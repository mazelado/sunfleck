import { useSearchParams } from "react-router";

import { useAddressSearch } from "../../lib/useAddressSearch";
import { filtersIn, type ListFilterValues, withFilters } from "./plantsList";

/**
 * The plant list's search and filters, kept in its address, so Back returns to the same list
 * (and Today can link to the plants that need a routine). Changing them replaces the address in
 * place, keeping the scroll position.
 */
export function useListFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const values = filtersIn(searchParams);
  const changeFilters = (changed: Partial<ListFilterValues>) => {
    setSearchParams((params) => withFilters(params, changed), {
      replace: true,
      preventScrollReset: true,
    });
  };
  const [search, changeSearch] = useAddressSearch(values.q, (q) => {
    changeFilters({ q });
  });
  return { values, changeFilters, search, changeSearch };
}
