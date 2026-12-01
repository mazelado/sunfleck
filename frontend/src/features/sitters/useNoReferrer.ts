import { useEffect } from "react";

/**
 * Send no referrer from this page: its address holds a sitter's private token, which links
 * and images would otherwise pass on.
 */
export function useNoReferrer(): void {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "referrer";
    meta.content = "no-referrer";
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);
}
