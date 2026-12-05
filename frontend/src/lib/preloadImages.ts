/**
 * Start fetching images the page will show before it has drawn them, at high priority: for the
 * one or two most likely to be the largest thing on screen when their addresses come from data
 * (so the browser can't find them in the page early). The <img> then uses the fetched copy.
 */
export function preloadImages(urls: string[]) {
  for (const url of urls) {
    if (document.head.querySelector(`link[rel="preload"][href="${CSS.escape(url)}"]`)) continue;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = url;
    link.fetchPriority = "high";
    // Once fetched, the browser's cache has it; the link has done its job.
    link.onload = link.onerror = () => {
      link.remove();
    };
    document.head.append(link);
  }
}
