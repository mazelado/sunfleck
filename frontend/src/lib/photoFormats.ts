/** What a photo is shrunk to before upload, in the page or in a worker (photos.ts). */

/** Photos are stored at most this many pixels on their long edge (matches the server). */
const MAX_EDGE = 2048;

export interface Format {
  type: string;
  quality: number;
  extension: string;
}

// The server stores photos as WebP at quality 82, so sending WebP just above that loses nothing
// it keeps, at about half the size of a JPEG (a 12-megapixel phone photo: 280 KB, not 567 KB).
export const WEBP: Format = { type: "image/webp", quality: 0.85, extension: "webp" };
// For browsers that can't make WebP (they make a PNG instead, larger than the photo).
export const JPEG: Format = { type: "image/jpeg", quality: 0.9, extension: "jpg" };

/** A smaller copy of a photo, and what it is. */
export interface Shrunk {
  blob: Blob;
  format: Format;
}

/** The size to shrink a photo of this size to, or null if it's small enough already. */
export function shrunkSize(
  width: number,
  height: number,
): { width: number; height: number } | null {
  const scale = MAX_EDGE / Math.max(width, height);
  if (scale >= 1) {
    return null;
  }
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
