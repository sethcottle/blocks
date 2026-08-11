/*
  The emitter and the guards.

  Two things are being pinned here. The first is that every number a specimen
  prints came from the token source and every colour it PAINTS came from a
  `var()` — the property that makes a parser bug visible instead of plausible.
  The second is that the refusals refuse: an empty ramp, a blank sample, a
  theme-varying step, a stale paste.
*/

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  assertColourRamp,
  assertSpecimenMarkup,
  assertThemes,
  assertTypeScale,
} from "../src/guards.ts";
import { clampEnds, gridStep, type RenderContext, remToPx, renderSpecimen } from "../src/render.ts";
import { createTokenSource } from "../src/token-source.ts";

const CSS = `
  :root {
    --blocks-bg-ground: light-dark(#fbfbfa, #0a0a0b);
    --blocks-bg-raised: light-dark(#f1f1ee, #17171a);
    --blocks-ink: light-dark(#16161a, #ededef);
    --blocks-ink-faint: light-dark(#6b6b74, #82828a);
    --blocks-accent: light-dark(#6123c0, #af97ff);
    --blocks-accent-on: var(--blocks-bg-ground);
    --blocks-rule: light-dark(#e3e3de, #26262a);
    --blocks-font-text: system-ui, sans-serif;
    --blocks-fs-meta: 0.75rem;
    --blocks-fs-prose: 1.0625rem;
    --blocks-fs-title: clamp(1.375rem, 1.24rem + 0.66vw, 1.75rem);
    --blocks-lh-normal: 1.5;
    --blocks-space-0: 0;
    --blocks-space-1: 0.25rem;
    --blocks-space-2: 0.5rem;
    --blocks-space-6: 1.5rem;
  }
`;

const context: RenderContext = { source: createTokenSource({ css: CSS, file: "tokens.css" }) };

const ramp = (extra: Record<string, unknown> = {}) =>
  renderSpecimen(
    { kind: "colour", group: "ink", on: "bg-raised", use: "text", ...extra } as never,
    context,
  );

describe("the colour ramp", () => {
  it("paints every swatch with var(--token), never with a parsed value", () => {
    const html = ramp();
    assert.match(html, /style="background-color: var\(--blocks-ink\)"/);
    assert.match(html, /style="background-color: var\(--blocks-bg-raised\)"/);
  });

  it("prints the resolved value, the ratio, and the grade as a word", () => {
    const html = ramp();
    assert.match(html, /<code>#16161A<\/code>/);
    assert.match(html, />15\.95:1</);
    assert.ok(html.includes(", AAA<"));
  });

  it("carries both themes and marks which is which", () => {
    const html = ramp();
    assert.match(html, /data-blocks-theme-note="light"/);
    assert.match(html, /data-blocks-theme-note="dark"/);
    assert.ok(html.includes("#16161A"));
    assert.ok(html.includes("#EDEDEF"));
  });

  it("states one theme with NO theme-note attribute when asked for one", () => {
    const html = ramp({ themes: ["dark"] });
    assert.doesNotMatch(html, /data-blocks-theme-note/);
    assert.ok(html.includes("#EDEDEF"));
    assert.ok(!html.includes("#16161A"));
    assert.match(html, /dark theme/);
  });

  it("paints the card with the plane when the card's own labels survive on it", () => {
    assert.match(
      ramp(),
      /^<div class="blocks-specimen [^>]*style="background-color: var\(--blocks-bg-raised\)"/,
    );
  });

  it("does NOT paint the card when the plane would fail its labels", () => {
    /* --blocks-ink on --blocks-accent is about 2:1. The swatch still carries
       the accent as a surround, so the measurement is unchanged. */
    const html = renderSpecimen(
      { kind: "colour", tokens: ["accent-on"], on: "accent", use: "text" },
      context,
    );
    assert.doesNotMatch(html, /^<div class="blocks-specimen [^>]*style=/);
    assert.match(
      html,
      /class="blocks-specimen-swatch__tile"[^>]*style="background-color: var\(--blocks-accent\)"/,
    );
  });

  it("grades by declared use, not by the number alone", () => {
    const nonText = renderSpecimen(
      { kind: "colour", tokens: ["rule"], on: "bg-ground", use: "non-text" },
      context,
    );
    assert.ok(nonText.includes("below 3:1"));

    const decorative = renderSpecimen(
      { kind: "colour", tokens: ["rule"], on: "bg-ground", use: "decorative" },
      context,
    );
    assert.ok(decorative.includes("decorative, exempt"));
  });

  it("names the token file in its note", () => {
    assert.match(ramp(), /computed at build time from <code>tokens\.css<\/code>/);
  });

  it("stamps data-blocks-part on every themeable element", () => {
    const html = ramp({ caption: "The ramp." });
    for (const part of [
      "specimen",
      "specimen-caption",
      "specimen-head",
      "specimen-rows",
      "specimen-row",
      "specimen-swatch-tile",
      "specimen-swatch-fill",
      "specimen-ratio",
      "specimen-note",
    ]) {
      assert.ok(html.includes(`data-blocks-part="${part}"`), `missing part ${part}`);
    }
  });

  it("emits a real list with role=list", () => {
    assert.match(ramp(), /<ul class="blocks-specimen__rows" role="list"/);
  });

  it("emits no blank line, which would end the HTML block in markdown", () => {
    assert.doesNotMatch(ramp({ caption: "A caption." }), /\n\s*\n/);
  });

  /*
    The invariant above is only tested where it cannot fail unless author
    text is tested too: the caption is written verbatim into the caption
    paragraph AND into `data-caption`, so a blank line in it emits one.
  */
  it("refuses a caption containing a blank line rather than reflowing it", () => {
    assert.throws(() => ramp({ caption: "One.\n\nTwo." }), /containing a blank line/);
    assert.throws(() => ramp({ caption: "One.\r\n \r\nTwo." }), /containing a blank line/);
  });

  it("allows a single newline in a caption, which the guard normalises away", () => {
    const html = ramp({ caption: "One sentence,\nwrapped." });
    assert.doesNotMatch(html, /\n\s*\n/);
    assert.doesNotThrow(() => assertSpecimenMarkup(html, "docs/tokens.md", context));
  });

  it("refuses a type sample containing a blank line", () => {
    assert.throws(
      () =>
        renderSpecimen(
          {
            kind: "type",
            group: "fs",
            face: "font-text",
            lineHeight: "lh-normal",
            sample: "One.\n\nTwo.",
          },
          context,
        ),
      /containing a blank line/,
    );
  });

  it("escapes author text rather than trusting it", () => {
    const html = ramp({ caption: '<script>alert("x")</script>' });
    assert.ok(!html.includes("<script>"));
    assert.match(html, /&lt;script&gt;/);
    assert.match(html, /data-caption="&lt;script&gt;alert\(&quot;x&quot;\)/);
  });

  it("refuses a token name that could break out of a style attribute", () => {
    const hostile = createTokenSource({
      css: `:root { --blocks-bg-raised: #fff; --blocks-ink: #000; --blocks-x-evil\\): #fff; }`,
      file: "tokens.css",
    });
    assert.throws(
      () =>
        renderSpecimen(
          { kind: "colour", group: "x", on: "bg-raised", use: "text" },
          { source: hostile },
        ),
      /not a plain custom property name/,
    );
  });
});

describe("the type scale", () => {
  const type = () =>
    renderSpecimen(
      { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "Sample" },
      context,
    );

  it("sets each sample with the token itself", () => {
    assert.match(type(), /font-size: var\(--blocks-fs-prose\)/);
    assert.match(type(), /font-family: var\(--blocks-font-text\)/);
    assert.match(type(), /line-height: var\(--blocks-lh-normal\)/);
  });

  it("prints a fixed size with its pixel translation", () => {
    assert.ok(type().includes("1.0625rem, 17px"));
  });

  it("prints BOTH ends of a clamp and never a single invented number", () => {
    assert.ok(type().includes("1.375rem to 1.75rem, 22px to 28px with the viewport"));
  });

  it("says the pixel figures are at a 16px root, not the truth", () => {
    assert.match(type(), /at a 16px root/);
    assert.match(
      type(),
      /a reader who has changed their font size gets larger text and the same tokens/,
    );
  });

  it("honours a different root size for the translation only", () => {
    const html = renderSpecimen(
      { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "S" },
      { ...context, rootPx: 20 },
    );
    assert.ok(html.includes("1.0625rem, 21.25px"));
    assert.match(html, /font-size: var\(--blocks-fs-prose\)/);
  });

  it("refuses a step that differs between themes", () => {
    const drifting = createTokenSource({
      css: `
        :root { --blocks-fs-a: 1rem; --blocks-font-text: sans-serif; --blocks-lh-normal: 1.5; }
        @media (prefers-color-scheme: dark) { :root { --blocks-fs-a: 1.5rem; } }
      `,
      file: "tokens.css",
    });
    assert.throws(
      () =>
        renderSpecimen(
          { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "S" },
          { source: drifting },
        ),
      /finds --blocks-fs-a declared as 1rem in the light theme and 1\.5rem in the dark theme/,
    );
  });

  it("refuses a line height that differs between themes", () => {
    const drifting = createTokenSource({
      css: `
        :root { --blocks-fs-a: 1rem; --blocks-font-text: sans-serif; --blocks-lh-normal: 1.5; }
        [data-theme="dark"] { --blocks-lh-normal: 1.2; }
      `,
      file: "tokens.css",
    });
    assert.throws(
      () =>
        renderSpecimen(
          { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "S" },
          { source: drifting },
        ),
      /one label cannot describe both/,
    );
  });

  it("refuses a face that one theme does not declare", () => {
    const missing = createTokenSource({
      css: `
        :root { --blocks-fs-a: 1rem; --blocks-lh-normal: 1.5; }
        @media (prefers-color-scheme: light) { :root { --blocks-font-text: serif; } }
      `,
      file: "tokens.css",
    });
    assert.throws(
      () =>
        renderSpecimen(
          { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "S" },
          { source: missing },
        ),
      /--blocks-font-text, which tokens\.css does not declare for the dark theme/,
    );
  });

  it("refuses a group that resolves to different tokens per theme", () => {
    const uneven = createTokenSource({
      css: `
        :root { --blocks-fs-a: 1rem; --blocks-font-text: serif; --blocks-lh-normal: 1.5; }
        [data-theme="light"] { --blocks-fs-b: 2rem; }
      `,
      file: "tokens.css",
    });
    assert.throws(
      () =>
        renderSpecimen(
          { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "S" },
          { source: uneven },
        ),
      /resolves to different tokens in different themes/,
    );
  });
});

describe("the spacing scale", () => {
  const space = (source = context) => renderSpecimen({ kind: "space", group: "space" }, source);

  it("sets each bar's width with the token itself", () => {
    assert.match(space(), /style="inline-size: var\(--blocks-space-1\)"/);
  });

  it("keeps a zero step as a real row and does not say 0 twice", () => {
    assert.match(space(), /<code>--blocks-space-0<\/code>, <span class="blocks-tabular">0<\/span>/);
    assert.match(space(), /style="inline-size: var\(--blocks-space-0\)"/);
  });

  it("DERIVES the grid claim instead of asserting it", () => {
    assert.match(
      space(),
      /every step is a whole number of the 4px grid — derived from the steps themselves/,
    );
  });

  it("drops the grid claim entirely when the scale is not on a whole-pixel grid", () => {
    const odd = createTokenSource({
      css: `:root { --blocks-space-1: 0.3rem; --blocks-space-2: 0.7rem; }`,
      file: "tokens.css",
    });
    const html = space({ source: odd });
    assert.doesNotMatch(html, /grid/);
    assert.match(html, /at a 16px root\./);
  });

  it("drops the grid claim when a step is not a length it can read", () => {
    const fluid = createTokenSource({
      css: `:root { --blocks-space-1: 0.25rem; --blocks-space-2: clamp(1rem, 2vw, 3rem); }`,
      file: "tokens.css",
    });
    assert.doesNotMatch(space({ source: fluid }), /grid/);
  });
});

describe("gridStep", () => {
  it("finds the largest whole-pixel divisor", () => {
    assert.equal(gridStep(["0", "0.25rem", "0.5rem", "2rem"], 16), 4);
    assert.equal(gridStep(["8px", "16px", "24px"], 16), 8);
    assert.equal(gridStep(["0.5rem", "1rem"], 16), 8);
  });

  it("declines a scale with fewer than two non-zero steps", () => {
    assert.equal(gridStep(["0", "1rem"], 16), undefined);
    assert.equal(gridStep([], 16), undefined);
  });

  it("declines a value it cannot read as a length", () => {
    assert.equal(gridStep(["1rem", "2em"], 16), undefined);
    assert.equal(gridStep(["1rem", "clamp(1rem, 2vw, 3rem)"], 16), undefined);
  });

  it("declines a divisor below a whole pixel", () => {
    assert.equal(gridStep(["0.03125rem", "0.09375rem"], 16), undefined);
  });

  it("declines a step that is not a whole number of pixels", () => {
    assert.equal(gridStep(["0.1rem", "0.2rem"], 16), undefined);
  });
});

describe("length helpers", () => {
  it("translates rem at the given root", () => {
    assert.equal(remToPx("1.0625rem", 16), "17px");
    assert.equal(remToPx("1rem", 20), "20px");
    assert.equal(remToPx("0", 16), "0px");
  });

  it("drops false precision from the translation", () => {
    assert.equal(remToPx("0.6875rem", 16), "11px");
  });

  it("leaves a value it cannot translate alone", () => {
    assert.equal(remToPx("2em", 16), undefined);
    assert.equal(remToPx("clamp(1rem, 2vw, 3rem)", 16), undefined);
  });

  it("splits a clamp at depth, not at every comma", () => {
    assert.deepEqual(clampEnds("clamp(1rem, calc(1rem + 2vw), 3rem)"), ["1rem", "3rem"]);
    assert.deepEqual(clampEnds("clamp(1rem, min(2vw, 3rem), 4rem)"), ["1rem", "4rem"]);
    assert.equal(clampEnds("clamp(1rem, 2rem)"), undefined);
    assert.equal(clampEnds("1rem"), undefined);
  });
});

describe("prop guards", () => {
  it("refuses a ramp with neither a group nor tokens", () => {
    assert.throws(() => assertColourRamp({}), /needs either a group or a list of tokens/);
  });

  it("refuses a ramp with both", () => {
    assert.throws(
      () => assertColourRamp({ group: "ink", tokens: ["ink"] }),
      /answer the same question differently/,
    );
  });

  it("refuses an empty ramp, because an empty box looks finished", () => {
    assert.throws(() => assertColourRamp({ tokens: [] }), /looks finished/);
  });

  it("refuses a blank token name and a blank group", () => {
    assert.throws(() => assertColourRamp({ tokens: ["ink", " "] }), /blank token name/);
    assert.throws(() => assertColourRamp({ group: "  " }), /names no group/);
  });

  it("refuses a blank caption", () => {
    assert.throws(() => assertColourRamp({ group: "ink", caption: "   " }), /blank caption/);
  });

  it("refuses a caption or a sample with a blank line, at the prop that set it", () => {
    assert.throws(
      () => assertColourRamp({ group: "ink", caption: "One.\n\nTwo." }),
      /<ColourRamp> was given a caption containing a blank line/,
    );
    assert.throws(
      () => assertTypeScale({ sample: "One.\n\nTwo." }),
      /<TypeScale> was given a sample containing a blank line/,
    );
  });

  it("refuses a blank type sample, because the sample IS the specimen", () => {
    assert.throws(() => assertTypeScale({ sample: "  " }), /cannot be blank/);
  });

  it("checks a themes list and hands back a typed one", () => {
    assert.deepEqual(assertThemes(["dark"], "<ColourRamp>"), ["dark"]);
    assert.equal(assertThemes(undefined, "<ColourRamp>"), undefined);
    assert.throws(() => assertThemes(["sepia"], "<ColourRamp>"), /not a theme this package knows/);
    assert.throws(() => assertThemes(["dark", "dark"], "<ColourRamp>"), /twice/);
    assert.throws(() => assertThemes([], "<ColourRamp>"), /states no values at all/);
  });
});

describe("the drift guard", () => {
  it("accepts a block that still matches the token file", () => {
    const html = `<p>Before.</p>\n${ramp()}\n<p>After.</p>`;
    assert.doesNotThrow(() => assertSpecimenMarkup(html, "docs/tokens.md", context));
  });

  it("accepts a reindented paste", () => {
    const reindented = ramp()
      .split("\n")
      .map((line) => `    ${line.trim()}`)
      .join("\n");
    assert.doesNotThrow(() => assertSpecimenMarkup(reindented, "docs/tokens.md", context));
  });

  it("refuses a block whose printed value has gone stale, and prints the fix", () => {
    const stale = ramp().replace("#16161A", "#000000");
    assert.throws(
      () => assertSpecimenMarkup(stale, "docs/tokens.md", context),
      (error: Error) => {
        assert.match(error.message, /docs\/tokens\.md line 1/);
        assert.match(error.message, /no longer matches tokens\.css/);
        /* The message carries the current block, ready to paste. */
        assert.ok(error.message.includes('data-blocks-part="specimen"'));
        assert.ok(error.message.includes("#16161A"));
        return true;
      },
    );
  });

  it("refuses a block whose sentence lost a word", () => {
    const edited = ramp().replace("Colour tokens,", "Colours,");
    assert.throws(
      () => assertSpecimenMarkup(edited, "docs/tokens.md", context),
      /no longer matches/,
    );
  });

  it("names the line a later block starts on", () => {
    const html = `<p>One.</p>\n<p>Two.</p>\n${ramp().replace("15.95:1", "9.99:1")}`;
    assert.throws(() => assertSpecimenMarkup(html, "docs/tokens.md", context), /line 3/);
  });

  it("re-derives a single-theme block from its data-themes attribute", () => {
    assert.doesNotThrow(() =>
      assertSpecimenMarkup(ramp({ themes: ["dark"] }), "docs/tokens.md", context),
    );
  });

  it("re-derives a captioned block, and notices a hand-edited caption", () => {
    const captioned = ramp({ caption: "The text ramp." });
    assert.doesNotThrow(() => assertSpecimenMarkup(captioned, "docs/tokens.md", context));
    assert.throws(
      () =>
        assertSpecimenMarkup(
          captioned.replace(">The text ramp.<", ">Something else.<"),
          "docs/tokens.md",
          context,
        ),
      /no longer matches/,
    );
  });

  it("checks the type and space blocks too", () => {
    const type = renderSpecimen(
      { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "Sample" },
      context,
    );
    const space = renderSpecimen({ kind: "space", group: "space" }, context);
    assert.doesNotThrow(() => assertSpecimenMarkup(`${type}\n${space}`, "docs/tokens.md", context));
    assert.throws(
      () => assertSpecimenMarkup(type.replace("17px", "16px"), "docs/tokens.md", context),
      /no longer matches/,
    );
  });

  it("refuses a block that has lost the attribute saying what it is", () => {
    assert.throws(
      () =>
        assertSpecimenMarkup(
          ramp().replace(' data-specimen="colour"', ""),
          "docs/tokens.md",
          context,
        ),
      /no data-specimen attribute/,
    );
  });

  it("ignores a document with no specimen in it", () => {
    assert.doesNotThrow(() =>
      assertSpecimenMarkup("<p>Nothing here.</p>", "docs/tokens.md", context),
    );
  });

  /*
    A document that ILLUSTRATES the markup is not a document that pasted it.
    Every markdown-reading guard in the kit blanks code first; this one owes
    it to its own doc page, whose Anatomy fence is an elided example the
    guard used to report as drift — with a whole real specimen in the
    message, offered as the fix.
  */
  it("does not read a specimen quoted inside a fenced code block", () => {
    const stale = ramp().replace("#16161A", "#000000");
    const doc = `# Anatomy\n\n\`\`\`html\n${stale}\n\`\`\`\n\nAnd that is the tree.`;
    assert.doesNotThrow(() => assertSpecimenMarkup(doc, "docs/tokens.md", context));
  });

  it("does not read a specimen quoted inside an inline code span", () => {
    const doc = `A block opens with \`<div class="blocks-specimen blocks-specimen--colour">\` and closes.`;
    assert.doesNotThrow(() => assertSpecimenMarkup(doc, "docs/tokens.md", context));
  });

  it("still reads a real block after a fence, and still names its line", () => {
    const stale = ramp().replace("15.95:1", "9.99:1");
    const doc = `\`\`\`html\n${ramp()}\n\`\`\`\n${stale}`;
    /* The fenced copy spans as many lines as the block, plus the two fence
       lines, so the real one starts after them — a line number the blanking
       has to preserve. */
    const line = ramp().split("\n").length + 3;
    assert.throws(
      () => assertSpecimenMarkup(doc, "docs/tokens.md", context),
      new RegExp(`line ${line} no longer matches`),
    );
  });

  /* Blanking code must not blunt the half-paste refusal on real markup. */
  it("still refuses a real block that was pasted without its closing tag", () => {
    const half = ramp().split("\n").slice(0, -1).join("\n");
    assert.throws(
      () => assertSpecimenMarkup(half, "docs/tokens.md", context),
      /missing its closing <\/div>/,
    );
  });

  it("accepts the package's own doc page, which quotes the markup it checks", () => {
    const doc = readFileSync(
      new URL("../../../docs/packages/specimens.md", import.meta.url),
      "utf8",
    );
    assert.doesNotThrow(() => assertSpecimenMarkup(doc, "docs/packages/specimens.md", context));
  });

  it("round-trips a class of the author's own, including the kit's modifier spelling", () => {
    for (const className of ["my-ramp wide", "blocks-specimen--wide"]) {
      const html = ramp({ className });
      assert.ok(html.includes(`blocks-specimen--colour ${className}"`));
      assert.doesNotThrow(() => assertSpecimenMarkup(html, "docs/tokens.md", context));
    }
  });

  /* An author's class is INPUT — read back off the paste and rendered again —
     so adding or dropping one is not drift. The emitter's own two names are
     not input, and losing one is. */
  it("refuses a block that lost the kind modifier the emitter writes", () => {
    assert.throws(
      () =>
        assertSpecimenMarkup(
          ramp({ className: "wide" }).replace("blocks-specimen--colour ", ""),
          "docs/tokens.md",
          context,
        ),
      /no longer matches/,
    );
  });
});
