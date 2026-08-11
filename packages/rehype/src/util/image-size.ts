/*
  Intrinsic pixel dimensions, read from the file's own header.

  WHY THIS EXISTS AT ALL. `width` and `height` are required props on the
  <Figure> component because the browser cannot reserve an image's box without
  them, and layout shift is unfixable at render time. Markdown image syntax
  cannot carry either, which is why the figure component's markdown guard
  refuses `![alt](src)` outright. A pipeline CAN carry them — it has a file
  system — so this is the file that makes markdown images legal again: the
  numbers are measured from the bytes rather than typed by an author who would
  have to look them up.

  WHY IT READS A HEADER RATHER THAN DECODING. Every format below declares its
  size in the first few dozen bytes (JPEG in the first marker segment that is
  not metadata). Decoding would mean a dependency, megabytes of work per image,
  and a native module in a markdown pipeline. Reading at most 1 MiB of the
  front of a file and parsing its header costs microseconds, has no
  dependencies, and cannot fail in a way that produces a WRONG number — it
  produces `null`, and the caller refuses the build with a message telling the
  author to pass the dimensions explicitly.

  WHAT IT WILL NEVER DO IS FETCH. A remote src is never resolved over the
  network at build time: a build that reaches out is a build whose output
  depends on somebody else's uptime, whose sandboxed/offline runs fail, and
  which quietly tells a third party every time the site is rebuilt. Remote
  images owe explicit width and height, and the caller says so in its refusal.

  SVG IS A SPECIAL CASE and is handled as text: a `width`/`height` pair in
  user units, or a `viewBox` when there is none (which is the common shape,
  and the one that actually carries the aspect ratio). What it opens with is
  not assumed — a UTF-8 BOM, an XML declaration, a comment, or the
  `<!DOCTYPE svg …>` that Inkscape, Illustrator and older Windows tooling
  emit are all sniffed, because "unprobeable" is a refusal, and a refusal that
  is not true of the file is worse than no guard.

  ISOBMFF (AVIF/HEIC) IS WALKED, NEVER SEARCHED, for the same reason the
  paragraph above states as a promise: searching the head for the four bytes
  `ispe` reads compressed payload as a header, and "largest wins" then hands
  the chance match the answer. See the walk below.
*/

import { closeSync, openSync, readSync, statSync } from "node:fs";

export interface ImageSize {
  width: number;
  height: number;
}

/** How much of a file's front is read. JPEG is the only format that can push
    its size declaration back, and only ever behind metadata. */
const HEAD_BYTES = 1024 * 1024;

/**
 * Reads the head of a file. Returns `null` when it cannot be read at all,
 * which the caller reports as "no such file" rather than as "no dimensions" —
 * a src pointing at nothing is a different mistake from a format this cannot
 * parse.
 */
function readHead(path: string): Buffer | null {
  let fd: number | undefined;
  try {
    const stats = statSync(path);
    if (!stats.isFile()) return null;
    const length = Math.min(stats.size, HEAD_BYTES);
    const buffer = Buffer.alloc(length);
    fd = openSync(path, "r");
    readSync(fd, buffer, 0, length, 0);
    return buffer;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        /* Closing a handle that never opened is not an error worth having. */
      }
    }
  }
}

function ascii(buffer: Buffer, start: number, end: number): string {
  return buffer.subarray(start, end).toString("latin1");
}

function sizePng(buffer: Buffer): ImageSize | null {
  /* 8-byte signature, then the IHDR chunk: length(4) type(4) width(4)
     height(4). */
  if (buffer.length < 24) return null;
  if (ascii(buffer, 12, 16) !== "IHDR") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function sizeGif(buffer: Buffer): ImageSize | null {
  if (buffer.length < 10) return null;
  return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
}

function sizeJpeg(buffer: Buffer): ImageSize | null {
  let offset = 2;

  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      /* Marker desynchronisation: a fill byte or a corrupt segment. Walk
         forward to the next marker rather than guessing. */
      offset += 1;
      continue;
    }

    const code = buffer[offset + 1] ?? 0;

    /* Standalone markers carry no length. */
    if (code === 0x01 || (code >= 0xd0 && code <= 0xd9)) {
      offset += 2;
      continue;
    }

    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2) return null;

    /* SOF0–SOF15, minus the three that are not frame headers (DHT 0xC4,
       JPG 0xC8, DAC 0xCC). */
    const isFrameHeader =
      code >= 0xc0 && code <= 0xcf && code !== 0xc4 && code !== 0xc8 && code !== 0xcc;

    if (isFrameHeader) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }

    offset += 2 + length;
  }

  return null;
}

function sizeWebp(buffer: Buffer): ImageSize | null {
  if (buffer.length < 30) return null;
  const format = ascii(buffer, 12, 16);

  if (format === "VP8 ") {
    /* Lossy: the 3-byte start code, then 14-bit width and height. */
    if (ascii(buffer, 23, 26) !== "\x9d\x01\x2a") return null;
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    };
  }

  if (format === "VP8L") {
    if ((buffer[20] ?? 0) !== 0x2f) return null;
    const b0 = buffer[21] ?? 0;
    const b1 = buffer[22] ?? 0;
    const b2 = buffer[23] ?? 0;
    const b3 = buffer[24] ?? 0;
    return {
      width: 1 + (((b1 & 0x3f) << 8) | b0),
      height: 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)),
    };
  }

  if (format === "VP8X") {
    /* Extended: 24-bit little-endian canvas size minus one. */
    return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  }

  return null;
}

/*
  ISOBMFF (AVIF, HEIC) is a tree of length-prefixed boxes, and it is WALKED
  rather than searched.

  Searching the head for the four bytes `ispe` is the version of this that can
  produce a wrong number, which is the one failure this module's header
  promises is impossible. The head includes compressed payload (`mdat`), four
  arbitrary bytes match `ispe` in it eventually, and because a genuine file can
  carry several `ispe` boxes the rule that resolves them is "largest wins" —
  so a chance match reading 0xABABABAB × 0xABABABAB outranks the real header
  every time and the browser reserves a 2,880,154,539-pixel box.

  The walk goes only where the spec puts the box — `meta` → `iprp` → `ipco` —
  so payload is never read as a header, with a plausible-side bound as the
  second seal. Anything that does not parse produces `null`, and the caller
  refuses the build with instructions.
*/

/** Box header: size(4) type(4), or size(4) type(4) largesize(8) when size is
    1. `size === 0` means "to the end of the file". */
interface Box {
  type: string;
  /** First byte of the box's payload. */
  start: number;
  /** One past the box's last byte, CLAMPED to what was actually read — a box
      whose declared length runs past the 1 MiB head is walked as far as the
      bytes go rather than read out of bounds. */
  end: number;
}

function boxesIn(buffer: Buffer, start: number, end: number): Box[] {
  const out: Box[] = [];
  let offset = start;

  while (offset + 8 <= end) {
    const declared = buffer.readUInt32BE(offset);
    const type = ascii(buffer, offset + 4, offset + 8);
    let header = 8;
    let size = declared;

    if (declared === 1) {
      /* 64-bit length. Anything above 2^32 is far past the head this reads,
         so the high word only has to be recognised, not represented. */
      if (offset + 16 > end) break;
      header = 16;
      size =
        buffer.readUInt32BE(offset + 8) > 0
          ? Number.MAX_SAFE_INTEGER
          : buffer.readUInt32BE(offset + 12);
    } else if (declared === 0) {
      size = end - offset;
    }

    /* A length that cannot hold its own header is a desynchronised parse, not
       a box: stop rather than crawl forward guessing. */
    if (size < header) break;

    const next = offset + size;
    out.push({ type, start: offset + header, end: Math.min(next, end) });
    /* Belt and braces against a length that would not advance the cursor:
       the check above already rejects it, and a walker that can loop forever
       on a malformed file is not one a build can call. */
    if (next <= offset) break;
    offset = next;
  }

  return out;
}

/** The largest side an `ispe` box is believed to declare in practice. Above
    this the value is not an image, it is four bytes that happened to sit
    where a header would be. */
const ISOBMFF_MAX_SIDE = 65535;

/**
 * ISOBMFF (AVIF, HEIC): the size lives in an `ispe` property box, inside
 * `meta` → `iprp` → `ipco`.
 *
 * A file can carry SEVERAL — one per item, and a thumbnail is an item — so
 * this takes the LARGEST rather than the first. A thumbnail is smaller than
 * the image it is a thumbnail of by definition, which makes "largest" exact
 * for the shape that would otherwise be ambiguous, and the alternative (the
 * first box wins) is the one that can silently reserve a 320×240 box for a
 * 4000×3000 photograph. That reasoning holds among GENUINE `ispe` boxes,
 * which is why the walk above is what finds them.
 */
function sizeIsobmff(buffer: Buffer): ImageSize | null {
  const candidates: ImageSize[] = [];

  for (const top of boxesIn(buffer, 0, buffer.length)) {
    if (top.type !== "meta") continue;
    /* `meta` is a FullBox: version(1) + flags(3) before its children. */
    for (const inMeta of boxesIn(buffer, top.start + 4, top.end)) {
      if (inMeta.type !== "iprp") continue;
      for (const inIprp of boxesIn(buffer, inMeta.start, inMeta.end)) {
        if (inIprp.type !== "ipco") continue;
        for (const property of boxesIn(buffer, inIprp.start, inIprp.end)) {
          /* `ispe` is a FullBox too: version+flags(4) width(4) height(4). */
          if (property.type !== "ispe") continue;
          if (property.end - property.start < 12) continue;
          const width = buffer.readUInt32BE(property.start + 4);
          const height = buffer.readUInt32BE(property.start + 8);
          if (width <= 0 || height <= 0) continue;
          if (width > ISOBMFF_MAX_SIDE || height > ISOBMFF_MAX_SIDE) continue;
          candidates.push({ width, height });
        }
      }
    }
  }

  let best: ImageSize | null = null;
  for (const candidate of candidates) {
    if (best === null || candidate.width * candidate.height > best.width * best.height) {
      best = candidate;
    }
  }
  return best;
}

const NUMBER = /^\s*([+-]?[\d.]+)\s*(px)?\s*$/i;

/**
 * SVG, as text.
 *
 * `width`/`height` in user units when both are present and unitless (a
 * percentage or an em is a rendered size, not an intrinsic one), otherwise
 * the `viewBox`, which is what actually carries the ratio. Both are rounded
 * up to whole pixels: the attributes reserve a box, and a fractional
 * attribute value is not one.
 */
function sizeSvg(buffer: Buffer): ImageSize | null {
  const source = buffer.toString("utf8");
  const open = /<svg\b[^>]*>/i.exec(source);
  if (open === null) return null;
  const tag = open[0] ?? "";

  const attribute = (name: string): string | undefined => {
    const found = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
    return found ? (found[1] ?? found[2]) : undefined;
  };

  const width = NUMBER.exec(attribute("width") ?? "");
  const height = NUMBER.exec(attribute("height") ?? "");

  if (width && height) {
    const w = Math.ceil(Number(width[1]));
    const h = Math.ceil(Number(height[1]));
    if (w > 0 && h > 0) return { width: w, height: h };
  }

  const viewBox = (attribute("viewBox") ?? "")
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (viewBox.length === 4) {
    const w = Math.ceil(viewBox[2] ?? 0);
    const h = Math.ceil(viewBox[3] ?? 0);
    if (w > 0 && h > 0) return { width: w, height: h };
  }

  return null;
}

/**
 * Whether the head is SVG source.
 *
 * The three things a valid SVG can open with that are NOT the `<svg>` tag —
 * an XML declaration, a comment, and a DOCTYPE — all have to be recognised,
 * and the DOCTYPE is the one that matters: Inkscape, Illustrator and older
 * Windows tooling emit `<!DOCTYPE svg PUBLIC …>` routinely, and a sniff that
 * missed it reported a supported format as unmeasurable and refused the build
 * with a message that was not true of the file. The prefix read is a real one
 * rather than twelve bytes for the same reason, and the last resort is the
 * tag itself anywhere in the prefix, for a file that opens with several
 * comments or a stylesheet processing instruction.
 *
 * A false positive costs nothing: {@link sizeSvg} answers `null` for anything
 * with no `<svg>` element in it.
 */
function looksLikeSvg(buffer: Buffer): boolean {
  const prefix = ascii(buffer, 0, Math.min(buffer.length, 1024));
  if (/^\s*(<\?xml|<!--|<!doctype|<svg[\s/>])/i.test(prefix)) return true;
  return /<svg[\s/>]/i.test(prefix);
}

/** Every format this can measure, for the refusal message. */
export const PROBEABLE_FORMATS = "PNG, JPEG, GIF, WebP, AVIF/HEIC, and SVG";

/**
 * The intrinsic size of an image file, or `null` when the format is not one
 * of {@link PROBEABLE_FORMATS} or the header does not parse.
 *
 * Never throws: an unreadable file is a `null` the caller turns into a build
 * error naming the file, which is a better message than an ENOENT stack.
 */
export function probeImageSize(path: string): ImageSize | null {
  const raw = readHead(path);
  if (raw === null) return null;

  /* A leading UTF-8 BOM belongs to the encoding, not to the markup, and it is
     what Windows tooling writes in front of an SVG. Left in place it puts
     three bytes before every signature test, so a perfectly valid file
     measured as unprobeable. No binary format below starts with EF BB BF, so
     dropping it is safe for all of them. */
  const buffer = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf ? raw.subarray(3) : raw;
  if (buffer.length < 12) return null;

  const signature = ascii(buffer, 0, 12);

  let size: ImageSize | null = null;

  if (signature.startsWith("\x89PNG\r\n\x1a\n")) size = sizePng(buffer);
  else if (signature.startsWith("GIF8")) size = sizeGif(buffer);
  else if (signature.startsWith("\xff\xd8\xff")) size = sizeJpeg(buffer);
  else if (signature.startsWith("RIFF") && signature.slice(8, 12) === "WEBP") {
    size = sizeWebp(buffer);
  } else if (ascii(buffer, 4, 8) === "ftyp") size = sizeIsobmff(buffer);
  else if (looksLikeSvg(buffer)) size = sizeSvg(buffer);

  if (size === null) return null;
  if (!Number.isFinite(size.width) || !Number.isFinite(size.height)) return null;
  if (size.width <= 0 || size.height <= 0) return null;
  return { width: Math.round(size.width), height: Math.round(size.height) };
}

/*
  The cache. Keyed on path + mtime + size, so a watch-mode dev server that
  replaces an image gets the new dimensions instead of the ones from the
  build before it — a plain path key is the version of this that ships a
  stale aspect ratio to exactly the person who just fixed it.
*/
const cache = new Map<string, ImageSize | null>();

export function probeImageSizeCached(path: string): ImageSize | null {
  let key = path;
  try {
    const stats = statSync(path);
    key = `${path}:${stats.mtimeMs}:${stats.size}`;
  } catch {
    /* Unreadable: probeImageSize will answer null, and the un-suffixed key
       is fine for a path that does not exist. */
  }

  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const size = probeImageSize(path);
  cache.set(key, size);
  return size;
}

/** Empties the cache. Exists for tests and for long-lived dev processes. */
export function clearImageSizeCache(): void {
  cache.clear();
}
