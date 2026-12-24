import { useEffect } from "react";

/** The browser's tab and history say which page it is, as do screen readers. */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} · Sunfleck`;
    return () => {
      document.title = "Sunfleck";
    };
  }, [title]);
}
