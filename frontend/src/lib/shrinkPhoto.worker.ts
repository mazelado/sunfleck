/**
 * Shrinks a photo for upload away from the page (photos.ts), so the page keeps answering taps:
 * decoding, drawing and encoding a phone photo takes a single ~200 ms task on a phone.
 * Receives a File; answers `{ shrunk }` (null if the photo is small enough already), or
 * `{ failed: true }` if it couldn't, and the page tries itself.
 */
import { type Canvas, shrinkOn, type Shrunk } from "./photoFormats";

export type Answer = { shrunk: Shrunk | null } | { failed: true };

self.onmessage = async (event: MessageEvent<File>) => {
  let answer: Answer;
  try {
    answer = { shrunk: await shrinkOn(makeCanvas, event.data) };
  } catch {
    answer = { failed: true };
  }
  self.postMessage(answer);
};

function makeCanvas(width: number, height: number): Canvas {
  const context = new OffscreenCanvas(width, height).getContext("2d");
  if (!context) {
    throw new Error("No 2D canvas in this worker.");
  }
  return { context, encode: (format) => context.canvas.convertToBlob(format) };
}
