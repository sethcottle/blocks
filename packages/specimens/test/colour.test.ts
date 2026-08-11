/*
  colour.ts against known values.

  The numbers asserted here come from three places, none of them this file's
  opinion: the WCAG 2.x definition (white on black is exactly 21:1, and the
  0.04045/12.92/2.4 curve is stated arithmetic), the worked example carried in
  @blocks-md/core tokens.css and in this package's own header (the
  `oklch(0.72 0.3 293)` fork), and the CSS Color 4 §13 algorithm's own
  behaviour, pinned so a "simplification" of the bisection shows up as a
  failing test rather than as a quietly different ratio.
*/

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  contrast,
  contrastHex,
  formatRatio,
  gradeOf,
  hexToLinear,
  luminance,
  measure,
  readColour,
} from "../src/colour.ts";

describe("luminance and contrast", () => {
  it("puts white at 1 and black at 0", () => {
    assert.equal(luminance(hexToLinear("#ffffff")), 1);
    assert.equal(luminance(hexToLinear("#000000")), 0);
  });

  it("measures white on black as exactly 21:1", () => {
    assert.equal(contrastHex("#ffffff", "#000000"), 21);
    assert.equal(formatRatio(contrastHex("#ffffff", "#000000")), "21.00:1");
  });

  it("is symmetric", () => {
    assert.equal(contrastHex("#16161a", "#fbfbfa"), contrastHex("#fbfbfa", "#16161a"));
  });

  it("takes linear-light triples directly, for a caller that already has them", () => {
    assert.equal(contrast(hexToLinear("#ffffff"), hexToLinear("#000000")), 21);
  });

  it("reproduces the WCAG worked example: #767676 on white is 4.54:1", () => {
    assert.equal(formatRatio(contrastHex("#767676", "#ffffff")), "4.54:1");
  });

  it("puts a colour against itself at 1:1", () => {
    assert.equal(contrastHex("#6123c0", "#6123c0"), 1);
  });

  it("expands three-digit hex the way the browser does", () => {
    assert.deepEqual(hexToLinear("#abc"), hexToLinear("#aabbcc"));
  });

  it("refuses a value that is not a plain hex", () => {
    assert.throws(() => contrastHex("rgb(0 0 0)", "#fff"), /not a plain sRGB hex/);
  });
});

describe("readColour", () => {
  it("reads a hex as one literal candidate", () => {
    const colour = readColour("#16161A", "test");
    assert.equal(colour.candidates.length, 1);
    assert.equal(colour.candidates[0]?.method, "literal");
    assert.equal(colour.display, "#16161A");
  });

  it("normalises case and three-digit form into the printed hex", () => {
    assert.equal(readColour("#abc", "test").display, "#AABBCC");
  });

  it("reads rgb() in both comma and space syntax", () => {
    assert.equal(readColour("rgb(97, 35, 192)", "test").display, "#6123C0");
    assert.equal(readColour("rgb(97 35 192)", "test").display, "#6123C0");
  });

  it("reads a percentage rgb()", () => {
    assert.equal(readColour("rgb(100% 100% 100%)", "test").display, "#FFFFFF");
  });

  it("reads an in-gamut oklch() as one candidate", () => {
    const colour = readColour("oklch(0.5 0.05 293)", "test");
    assert.equal(colour.candidates.length, 1);
    assert.equal(colour.candidates[0]?.method, "literal");
  });

  it("treats a `none` component as zero", () => {
    /* The display keeps the declaration and adds the colour it resolves to,
       because an oklch() is not readable as a swatch on its own. */
    assert.equal(readColour("oklch(0 none none)", "test").display, "oklch(0 none none), #000000");
  });

  for (const [value, pattern] of [
    ["#16161a80", /alpha channel/],
    ["rgba(0, 0, 0, 0.5)", /alpha channel/],
    ["oklch(0.5 0.1 293 / 50%)", /alpha channel/],
    ["oklch(from var(--x) l c h)", /relative colour syntax/],
    ["color-mix(in oklab, #fff, #000)", /not a colour this file can read/],
    ["transparent", /depends on what is behind it/],
    ["currentColor", /depends on what is behind it/],
    ["light-dark(#fff, #000)", /still a `light-dark\(\)` pair/],
    ["oklch(0.5 0.1)", /exactly three components/],
  ] as const) {
    it(`refuses ${value} with a corrective message`, () => {
      assert.throws(
        () => readColour(value, '<ColourRamp group="x" />'),
        (error: Error) => {
          assert.match(error.message, pattern);
          /* Every refusal names what asked and what it saw, or an author has
           nothing to act on (conventions §8). */
          assert.match(error.message, /<ColourRamp/);
          assert.ok(error.message.includes(value));
          return true;
        },
      );
    });
  }
});

describe("the dual-gamut measurement", () => {
  /*
    The worked example. conventions §2 and DECISIONS entry 3 both require
    computing the CSS Color 4 §13 chroma-reduction map AND the per-channel
    clamp, and publishing the lower. This is the declaration both documents
    quote.
  */
  const value = "oklch(0.72 0.3 293)";
  const darkRaised = "#17171a";

  it("produces two candidates, clamp first", () => {
    const colour = readColour(value, "test");
    assert.equal(colour.candidates.length, 2);
    assert.equal(colour.candidates[0]?.method, "clamp");
    assert.equal(colour.candidates[1]?.method, "map");
  });

  it("clamps to #B466FF — the hex tokens.css records", () => {
    assert.equal(readColour(value, "test").candidates[0]?.hex, "#B466FF");
  });

  it("maps to #AB89FF under the §13 bisection with its JND clause", () => {
    /*
      NOT the #AA8DFF that tokens.css's prose quotes for this half. #AA8DFF is
      the answer you get from a plain chroma reduction with no JND early exit
      (the true limit is #AA8EFF at C≈0.161); §13's JND clause stops the
      bisection sooner, at a more chromatic clipped colour. Pinned here
      because the difference is 0.2 of a contrast point and neither number is
      guessable — see docs/packages/specimens.md, which records the
      disagreement rather than silently taking a side.
    */
    assert.equal(readColour(value, "test").candidates[1]?.hex, "#AB89FF");
  });

  it("publishes the LOWER of the two ratios and flags the fork", () => {
    const result = measure(readColour(value, "test"), readColour(darkRaised, "test"));
    assert.equal(formatRatio(result.ratio), "5.35:1");
    assert.equal(formatRatio(result.best), "6.61:1");
    assert.equal(result.ambiguous, true);
    assert.ok(result.ratio < result.best);
  });

  it("does not flag a fork for an in-gamut value", () => {
    const result = measure(readColour("#af97ff", "test"), readColour(darkRaised, "test"));
    assert.equal(result.ambiguous, false);
    assert.equal(result.ratio, result.best);
  });

  it("measures a candidate at the eight bits it paints, not the float", () => {
    /* The candidate's linear triple is re-derived from its own hex, so the
       printed hex and the printed ratio describe the same colour. */
    const candidate = readColour("oklch(0.72 0.3 293)", "test").candidates[0];
    assert.deepEqual(candidate?.linear, hexToLinear(candidate?.hex ?? ""));
  });

  it("takes the worst case across BOTH sides when the plane forks too", () => {
    const forked = readColour("oklch(0.72 0.3 293)", "test");
    const result = measure(forked, forked);
    /* Every candidate of one side is compared with every candidate of the
       other, so a forked colour against itself still finds its worst pair at
       1:1 (clamp against clamp) — and its best above it, which is what proves
       the cross pairs were measured rather than only the matching ones. */
    assert.equal(result.ratio, 1);
    assert.ok(result.best > 1.2);
    assert.equal(result.ambiguous, true);
  });
});

describe("formatRatio", () => {
  it("prints two decimals, round-to-nearest", () => {
    assert.equal(formatRatio(4.567), "4.57:1");
    assert.equal(formatRatio(15.9452), "15.95:1");
    assert.equal(formatRatio(7), "7.00:1");
  });

  it("never rounds up across a WCAG threshold", () => {
    /* 4.4996 would print as "4.50:1" beside a grade, derived from the
       unrounded number, that says the pair does not clear AA. */
    assert.equal(formatRatio(4.4996), "4.49:1");
    assert.equal(formatRatio(2.999), "2.99:1");
    assert.equal(formatRatio(6.9999), "6.99:1");
  });

  it("still rounds up when the threshold is genuinely met", () => {
    assert.equal(formatRatio(4.5), "4.50:1");
    assert.equal(formatRatio(4.501), "4.50:1");
    assert.equal(formatRatio(7.004), "7.00:1");
  });
});

describe("gradeOf", () => {
  it("grades text against the three WCAG levels", () => {
    assert.equal(gradeOf(21, "text"), "aaa");
    assert.equal(gradeOf(7, "text"), "aaa");
    assert.equal(gradeOf(6.99, "text"), "aa");
    assert.equal(gradeOf(4.5, "text"), "aa");
    assert.equal(gradeOf(4.49, "text"), "aa-large");
    assert.equal(gradeOf(3, "text"), "aa-large");
    assert.equal(gradeOf(2.99, "text"), "below-3");
  });

  it("grades non-text against 1.4.11 alone", () => {
    assert.equal(gradeOf(3, "non-text"), "non-text-pass");
    assert.equal(gradeOf(2.99, "non-text"), "non-text-fail");
    assert.equal(gradeOf(21, "non-text"), "non-text-pass");
  });

  it("exempts decorative use at any ratio", () => {
    assert.equal(gradeOf(1.01, "decorative"), "decorative");
    assert.equal(gradeOf(21, "decorative"), "decorative");
  });

  it("returns a key rather than a word, so the words stay translatable", () => {
    assert.equal(typeof gradeOf(5, "text"), "string");
    assert.doesNotMatch(gradeOf(5, "text"), /\s/);
  });
});
