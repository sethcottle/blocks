/*
  @blocks-md/specimens — colour, gamut, and the contrast ratio a swatch prints.

  Every number a colour specimen shows is computed here, at build time, from
  the value the token file declares. Nothing is measured in a browser and
  nothing is copied from a table, so a swatch cannot go stale: change the
  token and the ratio next to it changes on the next build, or the build
  fails saying why.

  HOW THE RATIO IS DERIVED. WCAG 2.x relative luminance on sRGB, which is the
  definition rather than an approximation of it: each channel is normalised to
  0..1, linearised with the 0.04045 / 12.92 / 2.4 piecewise curve, weighted
  0.2126 / 0.7152 / 0.0722, and the two luminances become (lighter + 0.05) /
  (darker + 0.05). conventions §2 asks every colour pair in the kit to carry a
  measured ratio in a comment; this file is what measures them, so the
  comments in tokens.css and the numbers on a specimen page are the same
  arithmetic applied to the same declaration.

  THE PART THAT IS NOT ARITHMETIC, and the reason this file is longer than the
  formula: a value can have more than one true answer.

  An `oklch()` outside sRGB has to be brought back in, and there are two live
  behaviours. CSS Color 4 §13 says reduce chroma at constant lightness until
  the colour fits. Engines have instead shipped a plain per-channel clamp,
  which moves lightness and hue as well and lands somewhere else. The two
  answers are not close: `oklch(0.72 0.3 293)` clamps to #B466FF, which is
  5.37:1 on the kit's dark raised plane, and maps to #AB89FF, which is
  6.62:1. One declaration, 1.3 points apart, decided by the engine the reader
  happens to be using.

  ONE NUMBER IN THAT PARAGRAPH DISAGREES WITH tokens.css, DELIBERATELY, and
  the disagreement is recorded rather than resolved by fiat. The kit's
  tokens.css quotes the §13 half of this example as #AA8DFF at 6.78:1. That
  is the answer a PLAIN chroma reduction gives (its exact limit is #AA8EFF at
  C≈0.161, 6.83:1); §13's just-noticeable-difference clause stops the
  bisection earlier, at a more chromatic clipped colour, which is #AB89FF.
  This file implements the clause, so it publishes what the clause produces.
  The PUBLISHED number is unaffected either way — the clamp is the lower of
  the two in both readings, and 5.37:1 agrees to the hundredth — so the
  disagreement is confined to the informational half. docs/packages/
  specimens.md carries the full arithmetic.

  So this file computes BOTH and reports the LOWER. That is the only number
  that is true for every reader, and it is what conventions §2 and DECISIONS
  entry 3 both require ("compute both the spec chroma-reduction map and the
  per-channel clamp, and record the lower ratio"). A single measurement, from
  either method, is a claim about one engine dressed up as a fact about the
  palette.

  Every colour in the kit's own tokens.css today is a literal sRGB hex inside
  a `light-dark()`, which is the reason it is a literal sRGB hex: a hex cannot
  be gamut mapped, so the two methods return the same colour and the ratio is
  unambiguous. The machinery below is for the day somebody writes an `oklch()`
  into a palette, and it is what stops that day producing a specimen that
  quietly overstates its own contrast.

  NO ENGLISH LIVES HERE. `gradeOf()` returns a key, not a word (conventions
  §6): the words are in strings.ts where a translator can reach them.

  Ported from the seth-future token specimens, where the audit recorded this
  file as "pure, dependency-free TypeScript … the single most extraction-ready
  file in scope".
*/

/** Linear-light sRGB, 0..1 per channel, unclamped so gamut can be tested. */
export interface Linear {
  r: number;
  g: number;
  b: number;
}

interface Oklab {
  l: number;
  a: number;
  b: number;
}

/**
 * One sRGB colour a declared value can legally produce.
 *
 * `method` is how it got there: `literal` when the value was already an sRGB
 * colour, `clamp` and `map` for the two ways an out-of-gamut `oklch()` is
 * brought back in.
 */
export interface Candidate {
  method: "literal" | "clamp" | "map";
  hex: string;
  /**
   * Always re-derived from `hex`, never the float that produced it.
   *
   * This is a correctness rule rather than tidiness. A browser paints eight
   * bits per channel, so the ratio a reader is actually getting is the ratio
   * of the rounded colour. Measuring the float and printing the round leaves
   * a swatch whose hex and whose number describe two different colours:
   * measured, the clamp of `oklch(0.72 0.3 293)` came out 5.37:1 as a float
   * and 5.37:1 as the #B466FF printed beside it. Small, and exactly the kind
   * of small a specimen exists to make impossible.
   */
  linear: Linear;
}

export interface Colour {
  /** The declared value with `var()` and `light-dark()` resolved. */
  source: string;
  /** Printable form: the hex itself, or the `oklch()` with its resolved hexes. */
  display: string;
  /** One entry when the value is in gamut, two when it is not. Never empty. */
  candidates: Candidate[];
}

/* --------------------------------------------------------------------------
   CONVERSIONS
   -------------------------------------------------------------------------- */

function srgbToLinearChannel(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function linearToSrgbChannel(value: number): number {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

function toHex(linear: Linear): string {
  const channel = (value: number) => {
    const encoded = linearToSrgbChannel(value);
    const byte = Math.round(Math.min(1, Math.max(0, encoded)) * 255);
    return byte.toString(16).padStart(2, "0").toUpperCase();
  };

  return `#${channel(linear.r)}${channel(linear.g)}${channel(linear.b)}`;
}

/** The candidate for a colour, measured at the eight bits per channel it paints. */
function candidate(method: Candidate["method"], linear: Linear): Candidate {
  const hex = toHex(linear);
  return { method, hex, linear: hexToLinear(hex) };
}

/** Parses `#abc` or `#aabbcc` into linear-light sRGB. */
export function hexToLinear(hex: string): Linear {
  const digits = hex.slice(1);
  const full =
    digits.length === 3
      ? digits
          .split("")
          .map((d) => d + d)
          .join("")
      : digits;

  const byte = (start: number) => Number.parseInt(full.slice(start, start + 2), 16) / 255;

  return {
    r: srgbToLinearChannel(byte(0)),
    g: srgbToLinearChannel(byte(2)),
    b: srgbToLinearChannel(byte(4)),
  };
}

function oklchToOklab(l: number, c: number, hDegrees: number): Oklab {
  const h = (hDegrees * Math.PI) / 180;
  return { l, a: c * Math.cos(h), b: c * Math.sin(h) };
}

function oklabToLinear({ l, a, b }: Oklab): Linear {
  const lc = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mc = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const sc = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return {
    r: 4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
    g: -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
    b: -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc,
  };
}

function linearToOklab({ r, g, b }: Linear): Oklab {
  const lc = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const mc = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const sc = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return {
    l: 0.2104542553 * lc + 0.793617785 * mc - 0.0040720468 * sc,
    a: 1.9779984951 * lc - 2.428592205 * mc + 0.4505937099 * sc,
    b: 0.0259040371 * lc + 0.7827717662 * mc - 0.808675766 * sc,
  };
}

/* --------------------------------------------------------------------------
   GAMUT

   The two answers, both real. See the header.
   -------------------------------------------------------------------------- */

/* Half a byte of slack. Tighter than this and a colour that rounds to a legal
   hex is reported out of gamut, which would fork a ratio that has one answer. */
const GAMUT_EPSILON = 1 / 512;

function inGamut({ r, g, b }: Linear): boolean {
  const low = -GAMUT_EPSILON;
  const high = 1 + GAMUT_EPSILON;
  return r >= low && r <= high && g >= low && g <= high && b >= low && b <= high;
}

function clip({ r, g, b }: Linear): Linear {
  const channel = (value: number) => Math.min(1, Math.max(0, value));
  return { r: channel(r), g: channel(g), b: channel(b) };
}

function deltaEOk(a: Linear, b: Linear): number {
  const one = linearToOklab(a);
  const two = linearToOklab(b);
  return Math.hypot(one.l - two.l, one.a - two.a, one.b - two.b);
}

/**
 * CSS Color 4 §13: reduce chroma at constant lightness and hue until the
 * colour is inside sRGB, taking the clipped result once it is within a
 * just-noticeable difference of the reduced one.
 *
 * The bisection and the 0.02 threshold are the algorithm as specified rather
 * than a simplification of it. Anything cheaper reports a different colour,
 * and a different colour is a different ratio, which is the whole reason this
 * function exists instead of a clamp.
 */
function gamutMap(l: number, c: number, h: number): Linear {
  if (l >= 1) return { r: 1, g: 1, b: 1 };
  if (l <= 0) return { r: 0, g: 0, b: 0 };

  const exact = oklabToLinear(oklchToOklab(l, c, h));
  if (inGamut(exact)) return exact;

  const JND = 0.02;
  let min = 0;
  let max = c;
  let minInGamut = true;
  let clipped = clip(exact);

  while (max - min > 1e-4) {
    const chroma = (min + max) / 2;
    const current = oklabToLinear(oklchToOklab(l, chroma, h));

    if (minInGamut && inGamut(current)) {
      min = chroma;
      continue;
    }

    clipped = clip(current);
    const difference = deltaEOk(clipped, current);

    if (difference < JND) {
      if (JND - difference < 1e-6) return clipped;
      minInGamut = false;
      min = chroma;
    } else {
      max = chroma;
    }
  }

  return clipped;
}

/* --------------------------------------------------------------------------
   PARSING

   Deliberately narrow. Every shape a token file can state unambiguously, and
   a build failure with the offending value in it for everything else, because
   a colour this file cannot read is a ratio it would otherwise have to guess
   at.
   -------------------------------------------------------------------------- */

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const HEX_WITH_ALPHA = /^#(?:[0-9a-f]{4}|[0-9a-f]{8})$/i;

/**
 * A refusal, thrown so the build stops with the value in the message.
 *
 * Guards in this kit are build errors with corrective messages, never lint
 * warnings (conventions §8), and the message always names what to change.
 */
function refuse(value: string, where: string, reason: string, fix: string): never {
  throw new Error(
    [
      `${where} resolves to \`${value}\`, which the colour specimen cannot measure.`,
      reason,
      fix,
    ].join(" "),
  );
}

/** A number, a percentage of `full`, a degree value, `none`, or NaN. */
function scalar(text: string, full: number): number {
  const trimmed = text.trim();
  /* CSS Color 4 missing components. `none` computes as zero for the purpose
     of producing a colour, which is what a swatch is painted with. */
  if (trimmed.toLowerCase() === "none") return 0;
  if (trimmed.endsWith("%")) return (Number(trimmed.slice(0, -1)) / 100) * full;
  if (trimmed.endsWith("deg")) return Number(trimmed.slice(0, -3));
  return Number(trimmed);
}

/**
 * The body of `name(...)` when the whole value is one function call.
 *
 * BALANCED, NOT `[^)]*`, and the difference is a wrong error message rather
 * than a wrong colour: `oklch(from var(--x) l c h)` contains a `)` of its
 * own, so the naive pattern does not match it at all and the value falls
 * through to the generic refusal — which tells an author their value is
 * unreadable without telling them the actual reason, that relative colour
 * syntax is resolved in the browser. Guard messages that name the real cause
 * are the whole point (conventions §8).
 */
function functionBody(value: string, name: RegExp): { body: string } | undefined {
  const open = value.indexOf("(");
  if (open === -1) return undefined;
  if (!name.test(value.slice(0, open).trim())) return undefined;

  let depth = 0;
  for (let i = open; i < value.length; i += 1) {
    if (value[i] === "(") depth += 1;
    else if (value[i] === ")") {
      depth -= 1;
      if (depth === 0) {
        return value.slice(i + 1).trim() === "" ? { body: value.slice(open + 1, i) } : undefined;
      }
    }
  }

  return undefined;
}

/**
 * Reads a resolved token value into every sRGB colour it can produce.
 *
 * @param value The declared value with `var()` and `light-dark()` already
 *   resolved for one theme — see token-source.ts, which does the resolving.
 * @param where What is asking, so a failure names the token and the specimen.
 */
export function readColour(value: string, where: string): Colour {
  const source = value.trim();
  const lower = source.toLowerCase();

  if (lower === "transparent" || lower === "currentcolor") {
    refuse(
      source,
      where,
      "Its painted colour depends on what is behind it or on an inherited value, and a token file states neither.",
      "Specimen the token this one sits on, or store the composited result as an opaque hex.",
    );
  }

  if (/^light-dark\s*\(/i.test(source)) {
    refuse(
      source,
      where,
      "It is still a `light-dark()` pair, so it names two colours rather than one.",
      "This is a bug in the specimen's token source rather than in your CSS: a value reaches the colour reader already resolved for one theme. Report it with the token name.",
    );
  }

  if (HEX_WITH_ALPHA.test(source)) {
    refuse(
      source,
      where,
      "It carries an alpha channel, and the contrast of a translucent colour depends on whatever is painted behind it, which a token does not know.",
      "Use an opaque hex, or measure the composited result and store that.",
    );
  }

  if (HEX.test(source)) {
    const only = candidate("literal", hexToLinear(source));
    return { source, display: only.hex, candidates: [only] };
  }

  const rgb = functionBody(source, /^rgba?$/i);
  if (rgb) {
    const parts = rgb.body.split(/[\s,/]+/).filter(Boolean);
    if (parts.length > 3) {
      refuse(
        source,
        where,
        "It carries an alpha channel, and the contrast of a translucent colour depends on whatever is painted behind it.",
        "Use an opaque colour.",
      );
    }
    if (parts.length < 3) {
      refuse(
        source,
        where,
        "It does not have three channels.",
        "Only the plain `rgb(r g b)` form can be measured here.",
      );
    }

    const channels = parts.map((part) => scalar(part, 255) / 255);
    if (channels.some((channel) => !Number.isFinite(channel))) {
      refuse(
        source,
        where,
        "One of its channels is not a number.",
        "Check the value in the token file.",
      );
    }

    const only = candidate("literal", {
      r: srgbToLinearChannel(channels[0] as number),
      g: srgbToLinearChannel(channels[1] as number),
      b: srgbToLinearChannel(channels[2] as number),
    });
    return { source, display: only.hex, candidates: [only] };
  }

  const oklch = functionBody(source, /^oklch$/i);
  if (oklch) {
    const inside = oklch.body;

    if (/\bfrom\b/i.test(inside)) {
      refuse(
        source,
        where,
        "It is relative colour syntax, so its result depends on a colour supplied at render time and there is nothing here to read.",
        "Specimen the token it derives from, or store the computed value as a hex.",
      );
    }

    const parts = inside.split("/");
    if (parts.length > 1) {
      refuse(
        source,
        where,
        "It carries an alpha channel, and the contrast of a translucent colour depends on whatever is painted behind it.",
        "Use an opaque colour.",
      );
    }

    const components = (parts[0] ?? "").trim().split(/\s+/);
    if (components.length !== 3) {
      refuse(
        source,
        where,
        "It does not have exactly three components.",
        "Only the simple `oklch(L C H)` form can be measured here.",
      );
    }

    const l = scalar(components[0] as string, 1);
    const c = scalar(components[1] as string, 0.4);
    const h = scalar(components[2] as string, 360);

    if ([l, c, h].some((component) => !Number.isFinite(component))) {
      refuse(
        source,
        where,
        "One of its three components is not a plain number, a percentage, a degree value, or `none`.",
        "Only the simple `oklch(L C H)` form can be measured here.",
      );
    }

    const exact = oklabToLinear(oklchToOklab(l, c, h));

    if (inGamut(exact)) {
      const only = candidate("literal", exact);
      return { source, display: `${source}, ${only.hex}`, candidates: [only] };
    }

    /*
      Out of sRGB, so there are two answers and both ship. Ordered clamp first
      because that is what the engines shipping a clamp paint, which makes it
      the one a reader is most likely to be looking at while reading the
      number beside it.
    */
    const clamped = candidate("clamp", clip(exact));
    const mapped = candidate("map", gamutMap(l, c, h));

    return {
      source,
      display: `${source}, ${clamped.hex} or ${mapped.hex}`,
      candidates: [clamped, mapped],
    };
  }

  return refuse(
    source,
    where,
    "It is not a colour this file can read: hex, `rgb()`, and the simple `oklch(L C H)` form are what a swatch can be measured from.",
    "A `color-mix()` or a relative colour depends on values resolved in the browser, so its ratio cannot be computed here. Store the result as a hex if it needs a swatch.",
  );
}

/* --------------------------------------------------------------------------
   CONTRAST
   -------------------------------------------------------------------------- */

/** WCAG 2.x relative luminance of a linear-light sRGB colour. */
export function luminance({ r, g, b }: Linear): number {
  const channel = (value: number) => Math.min(1, Math.max(0, value));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2.x contrast between two opaque sRGB colours. */
export function contrast(a: Linear, b: Linear): number {
  const one = luminance(a);
  const two = luminance(b);
  const lighter = Math.max(one, two);
  const darker = Math.min(one, two);
  return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG 2.x contrast between two hex colours. The comment-writing shortcut. */
export function contrastHex(a: string, b: string): number {
  if (!HEX.test(a.trim())) throw new Error(`\`${a}\` is not a plain sRGB hex.`);
  if (!HEX.test(b.trim())) throw new Error(`\`${b}\` is not a plain sRGB hex.`);
  return contrast(hexToLinear(a.trim()), hexToLinear(b.trim()));
}

export interface Measurement {
  /** The ratio to publish: the lowest any engine can produce. */
  ratio: number;
  /** The highest. Equal to `ratio` unless a value left sRGB. */
  best: number;
  /** True when the two gamut behaviours disagree, so the page can say so. */
  ambiguous: boolean;
}

/**
 * The contrast between a colour and the plane it sits on, taking the worst
 * case across every gamut answer either of them can produce.
 *
 * The minimum is not caution, it is the only defensible number. Publishing
 * the higher one means publishing a ratio that some readers are not getting,
 * which is the specific failure a specimen exists to make impossible.
 */
export function measure(colour: Colour, plane: Colour): Measurement {
  const ratios: number[] = [];

  for (const one of colour.candidates) {
    for (const two of plane.candidates) {
      ratios.push(contrast(one.linear, two.linear));
    }
  }

  const ratio = Math.min(...ratios);
  const best = Math.max(...ratios);

  return { ratio, best, ambiguous: best - ratio > 0.005 };
}

/* The three WCAG 2.x contrast thresholds a printed ratio can be read against. */
const THRESHOLDS = [3, 4.5, 7];

/**
 * Two decimals, the way tokens.css and DECISIONS both write a ratio —
 * round-to-nearest, EXCEPT that rounding may never carry a value up across a
 * threshold it does not actually meet.
 *
 * Round-to-nearest is the kit's existing written record: all 46 ratios in
 * @blocks-md/core tokens.css were re-derived with this file and every one of
 * them agrees to the hundredth under nearest, while 17 of them differ under a
 * plain floor. A specimen that printed 15.94 beside a comment saying 15.95
 * would look like the drift it exists to prevent.
 *
 * The exception is the part that is not cosmetic. A pair measured at 4.4996
 * is not a pair that clears AA, and `toFixed` prints one that says it does —
 * beside a grade, derived from the unrounded number, that says it does not.
 * On that one boundary the printed figure gives way, because a number a
 * reader checks against a threshold has to be safe to check.
 */
export function formatRatio(ratio: number): string {
  const nearest = Math.round(ratio * 100) / 100;
  const crosses = THRESHOLDS.some((threshold) => ratio < threshold && nearest >= threshold);
  const shown = crosses ? Math.floor(ratio * 100) / 100 : nearest;
  return `${shown.toFixed(2)}:1`;
}

export type Use = "text" | "non-text" | "decorative";

export type GradeKey =
  | "aaa"
  | "aa"
  | "aa-large"
  | "below-3"
  | "non-text-pass"
  | "non-text-fail"
  | "decorative";

/**
 * The WCAG grade as a key, which strings.ts turns into a word — because a
 * bare number asks the reader to remember four thresholds, and an English
 * word baked in here would be a string a translator cannot reach
 * (conventions §6).
 *
 * `use` is the author saying what the ramp is for, and it is the only thing
 * in a specimen that is not derived, because it cannot be: 1.31:1 is a
 * failure for body text and is correct for a hairline divider. tokens.css
 * already draws that line in prose, so a specimen that ignored it would grade
 * the rules and the leaders as failures of a job they were never given.
 */
export function gradeOf(ratio: number, use: Use): GradeKey {
  if (use === "decorative") return "decorative";

  if (use === "non-text") {
    /* WCAG 1.4.11. One threshold, and no enhanced level above it. */
    return ratio >= 3 ? "non-text-pass" : "non-text-fail";
  }

  if (ratio >= 7) return "aaa";
  if (ratio >= 4.5) return "aa";
  if (ratio >= 3) return "aa-large";
  return "below-3";
}
