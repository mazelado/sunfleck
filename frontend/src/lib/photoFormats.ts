/** Shrinking a photo before upload, in the page or in a worker (photos.ts). */

/** Photos are stored at most this many pixels on their long edge (matches the server). */
const MAX_EDGE = 2048;

interface Format {
  type: string;
  quality: number;
  extension: string;
}

// The server stores photos as WebP at quality 82, so sending WebP just above that loses nothing
// it keeps, at about half the size of a JPEG (a 12-megapixel phone photo: 280 KB, not 567 KB).
const WEBP: Format = { type: "image/webp", quality: 0.85, extension: "webp" };
// For browsers that can't make WebP (they make a PNG instead, larger than the photo).
const JPEG: Format = { type: "image/jpeg", quality: 0.9, extension: "jpg" };

/** A smaller copy of a photo, and what it is. */
export interface Shrunk {
  blob: Blob;
  format: Format;
}

/** The size to shrink a photo of this size to, or null if it's small enough already. */
function shrunkSize(width: number, height: number): { width: number; height: number } | null {
  const scale = MAX_EDGE / Math.max(width, height);
  if (scale >= 1) {
    return null;
  }
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** A canvas to draw a photo on: a <canvas> in the page, or an OffscreenCanvas in a worker. */
export interface Canvas {
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  encode: (format: Format) => Promise<Blob | null>;
}

type MakeCanvas = (width: number, height: number) => Canvas;

/** A smaller copy of the photo, or null if it's small enough already. Fails if the browser
 * can't decode it, or can't make a canvas. */
export async function shrinkOn(makeCanvas: MakeCanvas, file: File): Promise<Shrunk | null> {
  // Browsers turn the picture upright (from its EXIF orientation) while decoding it.
  const bitmap = await createImageBitmap(file);
  try {
    const size = shrunkSize(bitmap.width, bitmap.height);
    if (!size) {
      return null;
    }
    const canvas = makeCanvas(size.width, size.height);
    canvas.context.imageSmoothingQuality = "high";
    canvas.context.drawImage(bitmap, 0, 0, size.width, size.height);
    const format = await uploadFormat(makeCanvas);
    const blob = await canvas.encode(format);
    return blob && { blob, format };
  } finally {
    bitmap.close();
  }
}

/** WebP where the browser can make it (one that can't makes a PNG instead), else JPEG. */
async function uploadFormat(makeCanvas: MakeCanvas): Promise<Format> {
  const blob = await makeCanvas(1, 1)
    .encode(WEBP)
    .catch(() => null);
  return blob?.type === WEBP.type ? WEBP : JPEG;
}
