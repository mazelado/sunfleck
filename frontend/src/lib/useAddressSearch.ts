import { useDebouncedCallback, useWindowEvent } from "@mantine/hooks";
import { useState } from "react";

/**
 * A search field whose text is kept in the page's address, so Back returns to the same results.
 * It goes into the address once typing pauses, or as soon as a tap ends: written while a tapped
 * link is still opening its page, it would cancel that and leave the person where they were.
 * Leaving the page cancels it, so it never lands in the next page's address.
 *
 * `inAddress` is the search the address has now; `write` puts another one there.
 */
export function useAddressSearch(
  inAddress: string,
  write: (text: string) => void,
): [string, (text: string) => void] {
  const [search, setSearch] = useState(inAddress);
  const [written, setWritten] = useState(inAddress);
  const writeSearch = useDebouncedCallback((text: string) => {
    setWritten(text.trim());
    write(text);
  }, 250);
  // On release, not on press or when the field loses focus: the list may change once it's
  // written, and that would move a link from under the finger before the tap counts.
  useWindowEvent("pointerup", () => {
    writeSearch.flush();
  });
  const changeSearch = (text: string) => {
    setSearch(text);
    writeSearch(text);
  };
  // When the address's search changes some other way (the tab bar opens the list without one),
  // the field follows it. Not when it's the field's own search arriving: that could undo
  // letters typed meanwhile.
  const [shown, setShown] = useState(inAddress);
  if (inAddress !== shown) {
    setShown(inAddress);
    if (inAddress !== written) {
      setSearch(inAddress);
      setWritten(inAddress);
    }
  }
  return [search, changeSearch];
}
