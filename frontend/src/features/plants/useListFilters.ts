import { useDebouncedCallback } from "@mantine/hooks";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { filtersIn, type ListFilterValues, withFilters } from "./plantsList";

/**
 * The plant list's search and filters, kept in its address, so Back returns to the same list
 * (and Today can link to the plants that need a routine). Changing them replaces the address in
 * place, keeping the scroll position. The search field's text goes into the address once typing
 * pauses; leaving the page first cancels that, so it never lands in the next page's address.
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

  const [search, setSearch] = useState(values.q);
  const [written, setWritten] = useState(values.q);
  const writeSearch = useDebouncedCallback((text: string) => {
    setWritten(text.trim());
    changeFilters({ q: text });
  }, 250);
  const changeSearch = (text: string) => {
    setSearch(text);
    writeSearch(text);
  };
  // When the address's search changes some other way (the tab bar opens the list without one),
  // the field follows it. Not when it's the field's own search arriving: that could undo
  // letters typed meanwhile.
  const [shown, setShown] = useState(values.q);
  if (values.q !== shown) {
    setShown(values.q);
    if (values.q !== written) {
      setSearch(values.q);
      setWritten(values.q);
    }
  }
  return { values, changeFilters, search, changeSearch };
}
