import { Modal, type ModalProps } from "@mantine/core";
import { useEffect, useState } from "react";

import { returnFocus } from "../lib/returnFocus";

/**
 * A dialog that's drawn only while it's open, so it starts afresh each time. Mantine gives the
 * keyboard its place back when `opened` changes, which never happens here, so this does it: to
 * what opened the dialog, or to the page's heading when that's gone (e.g. its row was deleted).
 * A tap beside it doesn't close it, as that would lose what's been typed.
 */
export function Dialog(props: Omit<ModalProps, "opened">) {
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      returnFocus(opener);
    },
    [opener],
  );
  return <Modal opened closeOnClickOutside={false} {...props} />;
}
