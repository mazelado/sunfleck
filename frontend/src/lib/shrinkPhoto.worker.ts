/**
 * Shrinks a photo for upload away from the page (photos.ts), so the page keeps answering taps:
 * decoding, drawing and encoding a phone photo takes a single ~200 ms task on a phone.
 * Receives a File; answers `{ shrunk }` (null if the photo is small enough already), or
 * `{ failed: true }` if it couldn't, and the page tries itself.
 */
import { JPEG, type Format, type Shrunk, shrunkSize, WEBP } from "./photoFormats";

export type Answer = { shrunk: Shrunk | null } | { failed: true };

self.onmessage = async (event: MessageEvent<File>) => {
  let answer: Answer;
  try {
    answer = { shrunk: await shrink(event.data) };
  } catch {
    answer = { failed: true };
  }
  self.postMessage(answer);
};

async function shrink(file: File): Promise<Shrunk | null> {
  // Browsers turn the picture upright (from its EXIF orientation) while decoding it.
  const bitmap = await createImageBitmap(file);
  try {
    const size = shrunkSize(bitmap.width, bitmap.height);
    if (!size) {
      return null;
    }
    const context = new OffscreenCanvas(size.width, size.height).getContext("2d");
    if (!context) {
      throw new Error("No 2D canvas in this worker.");
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const format = await uploadFormat();
    const blob = await context.canvas.convertToBlob(format);
    return { blob, format };
  } finally {
    bitmap.close();
  }
}

/** WebP where the browser can make it (one that can't makes a PNG instead), else JPEG. */
async function uploadFormat(): Promise<Format> {
  const canvas = new OffscreenCanvas(1, 1);
  // Unlike a <canvas>, an OffscreenCanvas without a context can't be encoded at all.
  canvas.getContext("2d");
  const blob = await canvas.convertToBlob(WEBP).catch(() => null);
  return blob?.type === WEBP.type ? WEBP : JPEG;
}
