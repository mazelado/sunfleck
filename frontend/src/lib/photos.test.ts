import { afterEach, describe, expect, it, vi } from "vitest";

import { preparePhoto, readDateTaken } from "./photos";

/** A minimal JPEG whose EXIF data holds the date taken (and its offset from UTC, if given). */
function jpegWithDate(date: string, zone: string | null, littleEndian: boolean): Blob {
  const strings = [`${date}\0`, ...(zone ? [`${zone}\0`] : [])];
  const exifIfd = 26; // after the 8-byte header and IFD0 (2 + 12 + 4 bytes)
  const exifIfdSize = 2 + 12 * strings.length + 4;
  const tiff = new DataView(new ArrayBuffer(exifIfd + exifIfdSize + 32));
  const u16 = (at: number, value: number) => {
    tiff.setUint16(at, value, littleEndian);
  };
  const u32 = (at: number, value: number) => {
    tiff.setUint32(at, value, littleEndian);
  };
  tiff.setUint16(0, littleEndian ? 0x4949 : 0x4d4d);
  u16(2, 42);
  u32(4, 8);
  // IFD0: a pointer to the EXIF directory.
  u16(8, 1);
  u16(10, 0x8769);
  u16(12, 4);
  u32(14, 1);
  u32(18, exifIfd);
  // The EXIF directory: DateTimeOriginal, then OffsetTimeOriginal.
  u16(exifIfd, strings.length);
  let data = exifIfd + exifIfdSize;
  [0x9003, 0x9011].slice(0, strings.length).forEach((tag, i) => {
    const entry = exifIfd + 2 + i * 12;
    const text = strings[i] ?? "";
    u16(entry, tag);
    u16(entry + 2, 2);
    u32(entry + 4, text.length);
    u32(entry + 8, data);
    for (const char of text) tiff.setUint8(data++, char.charCodeAt(0));
  });
  const header = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  new DataView(header.buffer).setUint16(4, 2 + 6 + tiff.byteLength);
  return new Blob([header, tiff.buffer, new Uint8Array([0xff, 0xd9])], { type: "image/jpeg" });
}

describe("readDateTaken", () => {
  it.each([true, false])("reads the date and time zone (little-endian: %s)", async (little) => {
    const photo = jpegWithDate("2026:05:01 12:30:00", "+02:00", little);

    expect(await readDateTaken(photo)).toBe("2026-05-01T12:30:00+02:00");
  });

  it("reads a date without a time zone as local time", async () => {
    const photo = jpegWithDate("2025:12:24 08:00:00", null, true);

    expect(await readDateTaken(photo)).toBe("2025-12-24T08:00:00");
  });

  it.each([
    ["an unset camera clock", jpegWithDate("0000:00:00 00:00:00", null, true)],
    ["an impossible date", jpegWithDate("2026:02:30 12:00:00", null, true)],
    ["a PNG", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])])],
    ["a JPEG without EXIF", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2])])],
    ["an empty file", new Blob([])],
  ])("returns nothing for %s", async (_name, photo) => {
    expect(await readDateTaken(photo)).toBeNull();
  });
});

describe("preparePhoto", () => {
  it("uploads photos the browser can't decode as they are, with their date", async () => {
    // The test environment can't decode images, just like most browsers with HEIC photos.
    const photo = new File([jpegWithDate("2026:05:01 12:30:00", null, false)], "IMG_1.jpg");

    const prepared = await preparePhoto(photo);

    expect(prepared).toEqual({
      file: photo,
      filename: "IMG_1.jpg",
      takenAt: "2026-05-01T12:30:00",
    });
  });

  describe("in a browser that can decode the photo", () => {
    /** A browser that decodes a photo of this size and encodes the given types (else PNG). */
    function browser(width: number, height: number, encodes: string[]) {
      vi.stubGlobal(
        "createImageBitmap",
        vi.fn(() => Promise.resolve({ width, height, close: vi.fn() })),
      );
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
        drawImage: vi.fn(),
      } as unknown as CanvasRenderingContext2D);
      const toBlob = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
        this: HTMLCanvasElement,
        callback,
        type,
      ) {
        const made = type && encodes.includes(type) ? type : "image/png";
        callback(new Blob([`${String(this.width)}x${String(this.height)}`], { type: made }));
      });
      return { toBlob };
    }

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("shrinks a large photo to WebP, about half the size of a JPEG", async () => {
      const { toBlob } = browser(4032, 3024, ["image/webp", "image/jpeg"]);
      const photo = new File([jpegWithDate("2026:05:01 12:30:00", null, false)], "IMG_1.jpg");

      const prepared = await preparePhoto(photo);

      expect(prepared.filename).toBe("IMG_1.webp");
      expect(prepared.file.type).toBe("image/webp");
      expect(await prepared.file.text()).toBe("2048x1536");
      expect(prepared.takenAt).toBe("2026-05-01T12:30:00");
      expect(toBlob).toHaveBeenLastCalledWith(expect.any(Function), "image/webp", 0.85);
    });

    it("makes a JPEG where the browser can't make WebP", async () => {
      // Such a browser makes a PNG instead, which would be larger than the photo.
      const { toBlob } = browser(3024, 4032, ["image/jpeg"]);

      const prepared = await preparePhoto(new File(["photo"], "IMG_2.HEIC"));

      expect(prepared.filename).toBe("IMG_2.jpg");
      expect(prepared.file.type).toBe("image/jpeg");
      expect(await prepared.file.text()).toBe("1536x2048");
      expect(toBlob).toHaveBeenLastCalledWith(expect.any(Function), "image/jpeg", 0.9);
    });

    /** A browser with workers, whose worker answers as given. */
    function withWorker(answer: unknown) {
      vi.stubGlobal("OffscreenCanvas", vi.fn());
      const sent: unknown[] = [];
      vi.stubGlobal(
        "Worker",
        class {
          onmessage: ((event: { data: unknown }) => void) | null = null;
          postMessage(file: unknown) {
            sent.push(file);
            queueMicrotask(() => this.onmessage?.({ data: answer }));
          }
          terminate = vi.fn();
        },
      );
      return { sent };
    }

    it("shrinks in a worker where it can, so the page keeps answering taps", async () => {
      browser(4032, 3024, ["image/webp", "image/jpeg"]);
      const blob = new Blob(["2048x1536"], { type: "image/webp" });
      const { sent } = withWorker({
        shrunk: { blob, format: { type: "image/webp", quality: 0.85, extension: "webp" } },
      });
      const photo = new File(["photo"], "IMG_3.jpg");

      const prepared = await preparePhoto(photo);

      expect(sent).toEqual([photo]);
      expect(prepared).toEqual({ file: blob, filename: "IMG_3.webp", takenAt: null });
      // Nothing was decoded in the page.
      expect(createImageBitmap).not.toHaveBeenCalled();
    });

    it("shrinks in the page if the worker can't", async () => {
      browser(4032, 3024, ["image/webp", "image/jpeg"]);
      withWorker({ failed: true });

      const prepared = await preparePhoto(new File(["photo"], "IMG_4.jpg"));

      expect(prepared.filename).toBe("IMG_4.webp");
      expect(await prepared.file.text()).toBe("2048x1536");
    });

    it("uploads a photo that's small enough as it is", async () => {
      const { toBlob } = browser(1600, 1200, ["image/webp", "image/jpeg"]);
      const photo = new File(["photo"], "small.jpg");

      const prepared = await preparePhoto(photo);

      expect(prepared).toEqual({ file: photo, filename: "small.jpg", takenAt: null });
      expect(toBlob).not.toHaveBeenCalled();
    });
  });
});
