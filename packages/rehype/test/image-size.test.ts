/*
  The intrinsic-dimension probe, format by format.

  Every fixture is written byte by byte here rather than committed as a binary
  blob: the bytes ARE the test — a header this file constructs is one a reader
  can check against the format's specification without opening a hex editor.
*/

import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";

import { clearImageSizeCache, probeImageSize } from "../src/util/image-size.ts";

const directory = mkdtempSync(join(tmpdir(), "blocks-rehype-"));

after(() => {
  rmSync(directory, { recursive: true, force: true });
  clearImageSizeCache();
});

function write(name: string, bytes: Buffer | string): string {
  const path = join(directory, name);
  writeFileSync(path, bytes);
  return path;
}

test("PNG", () => {
  const header = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
  header.writeUInt32BE(13, 8);
  header.write("IHDR", 12, "latin1");
  header.writeUInt32BE(1200, 16);
  header.writeUInt32BE(800, 20);

  assert.deepEqual(probeImageSize(write("a.png", header)), { width: 1200, height: 800 });
});

test("GIF", () => {
  const header = Buffer.alloc(16);
  header.write("GIF89a", 0, "latin1");
  header.writeUInt16LE(64, 6);
  header.writeUInt16LE(48, 8);

  assert.deepEqual(probeImageSize(write("a.gif", header)), { width: 64, height: 48 });
});

test("JPEG — the size is found behind a metadata segment", () => {
  const app0 = Buffer.alloc(20);
  app0.writeUInt16BE(0xffd8, 0);
  app0.writeUInt16BE(0xffe0, 2);
  app0.writeUInt16BE(16, 4); /* segment length, payload only */
  app0.write("JFIF\0", 6, "latin1");

  const sof = Buffer.alloc(11);
  sof.writeUInt16BE(0xffc0, 0);
  sof.writeUInt16BE(9, 2);
  sof.writeUInt8(8, 4);
  sof.writeUInt16BE(1080, 5);
  sof.writeUInt16BE(1920, 7);

  assert.deepEqual(probeImageSize(write("a.jpg", Buffer.concat([app0, sof]))), {
    width: 1920,
    height: 1080,
  });
});

test("WebP (extended)", () => {
  const header = Buffer.alloc(30);
  header.write("RIFF", 0, "latin1");
  header.writeUInt32LE(22, 4);
  header.write("WEBP", 8, "latin1");
  header.write("VP8X", 12, "latin1");
  header.writeUInt32LE(10, 16);
  header.writeUIntLE(639, 24, 3); /* canvas width minus one */
  header.writeUIntLE(479, 27, 3);

  assert.deepEqual(probeImageSize(write("a.webp", header)), { width: 640, height: 480 });
});

/*
  ISOBMFF (AVIF/HEIC) is a tree of length-prefixed boxes: size(4) type(4)
  payload. `ispe` lives at meta → iprp → ipco, and `meta` is a FullBox, so its
  children start four bytes (version + flags) into its payload.
*/
function isoBox(type: string, ...payload: Buffer[]): Buffer {
  const body = Buffer.concat(payload);
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + body.length, 0);
  header.write(type, 4, "latin1");
  return Buffer.concat([header, body]);
}

function ispe(width: number, height: number): Buffer {
  const payload = Buffer.alloc(12);
  payload.writeUInt32BE(0, 0); /* version + flags */
  payload.writeUInt32BE(width, 4);
  payload.writeUInt32BE(height, 8);
  return isoBox("ispe", payload);
}

function avif(...properties: Buffer[]): Buffer {
  const ftyp = isoBox("ftyp", Buffer.from("avifavifmif1miaf", "latin1"));
  const meta = isoBox(
    "meta",
    Buffer.alloc(4) /* FullBox version + flags */,
    isoBox("iprp", isoBox("ipco", ...properties)),
  );
  return Buffer.concat([ftyp, meta]);
}

test("AVIF — the largest ispe wins, so a thumbnail cannot claim the box", () => {
  assert.deepEqual(probeImageSize(write("a.avif", avif(ispe(320, 240), ispe(4000, 3000)))), {
    width: 4000,
    height: 3000,
  });
});

test("AVIF — four bytes spelling ispe in the payload are not a header", () => {
  /*
    The regression that made this a box WALK rather than a search. The head
    read includes compressed payload, four arbitrary bytes eventually spell
    `ispe` in it, and "largest wins" means such a match outranks the real
    header every time — silently reserving a box of 0xABABABAB pixels per
    side. Searching cannot fail safely here; walking can.
  */
  const junk = Buffer.alloc(64, 0xab);
  junk.write("ispe", 20, "latin1");
  const file = Buffer.concat([avif(ispe(100, 100)), isoBox("mdat", junk)]);

  assert.deepEqual(probeImageSize(write("b.avif", file)), { width: 100, height: 100 });
});

test("AVIF — an ispe outside meta/iprp/ipco is not read at all", () => {
  const ftyp = isoBox("ftyp", Buffer.from("avifavifmif1miaf", "latin1"));
  const loose = Buffer.concat([ftyp, ispe(4000, 3000)]);

  assert.equal(probeImageSize(write("c.avif", loose)), null);
});

test("AVIF — an implausible side is refused rather than reserved", () => {
  assert.equal(probeImageSize(write("d.avif", avif(ispe(70000, 70000)))), null);
});

test("SVG — width and height in user units", () => {
  const path = write(
    "a.svg",
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"></svg>',
  );
  assert.deepEqual(probeImageSize(path), { width: 600, height: 400 });
});

test("SVG — the viewBox carries the ratio when there is no size", () => {
  const path = write("b.svg", '<?xml version="1.0"?><svg viewBox="0 0 24 16.5"></svg>');
  assert.deepEqual(probeImageSize(path), { width: 24, height: 17 });
});

test("a percentage width is a rendered size, not an intrinsic one", () => {
  const path = write("c.svg", '<svg width="100%" height="100%" viewBox="0 0 800 600"></svg>');
  assert.deepEqual(probeImageSize(path), { width: 800, height: 600 });
});

test("an unreadable or unknown file measures nothing rather than guessing", () => {
  assert.equal(probeImageSize(join(directory, "nothing-here.png")), null);
  assert.equal(probeImageSize(write("a.bmp", Buffer.from("BM not really a bitmap header"))), null);
});
