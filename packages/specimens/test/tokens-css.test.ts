/*
  The kit's own token file, end to end.

  THIS IS THE TEST THAT MAKES THE PACKAGE'S CLAIM CHECKABLE. @blocks-md/core
  tokens.css carries a measured WCAG ratio in a comment beside every colour
  pair (conventions §2). Those comments and this package's arithmetic are two
  independent statements about the same file, and if they ever disagree, one
  of them is wrong and both are published.

  So the claims are not retyped here. They are PARSED OUT OF THE COMMENTS and
  each one is recomputed:

      light #0a0a0a — ground 19.80:1 · raised 19.80:1 · row 18.16:1   AAA

  becomes three assertions — plus a fourth, that the hex the comment names for
  a theme is the hex the parser resolves that declaration to for that theme,
  which is what ties the prose to the declaration under it.

  A format change that stopped the pattern matching would make this test pass
  vacuously, so the count is asserted too.
*/

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { contrastHex, formatRatio, measure, readColour } from "../src/colour.ts";
import { renderSpecimen } from "../src/render.ts";
import { createTokenSource, THEMES, type Theme } from "../src/token-source.ts";

const PATH = new URL("../../core/src/styles/tokens.css", import.meta.url);
const CSS = readFileSync(PATH, "utf8");
const source = createTokenSource({ css: CSS, file: "packages/core/src/styles/tokens.css" });

const PLANES: Record<string, string> = {
  ground: "bg-ground",
  raised: "bg-raised",
  row: "bg-row",
};

interface Claim {
  theme: Theme;
  hex: string;
  plane: string;
  ratio: number;
}

/** Every `light #hex — ground N:1 · raised N:1 …` line in the comments. */
function claimsIn(css: string): Claim[] {
  const claims: Claim[] = [];
  const line = /^\s*(light|dark)\s+(#[0-9a-fA-F]{6})\s+—\s+(.+)$/gm;

  for (const match of css.matchAll(line)) {
    const theme = match[1] as Theme;
    const hex = match[2] as string;
    for (const part of (match[3] as string).matchAll(/(ground|raised|row)\s+(\d+\.\d+):1/g)) {
      claims.push({
        theme,
        hex,
        plane: PLANES[part[1] as string] as string,
        ratio: Number(part[2]),
      });
    }
  }

  return claims;
}

describe("the parser on the kit's own tokens.css", () => {
  it("finds tokens for both themes", () => {
    for (const theme of THEMES) {
      assert.ok(
        source.all(theme).length > 60,
        `${theme} resolved ${source.all(theme).length} tokens`,
      );
    }
  });

  it("resolves every light-dark() pair, leaving none behind", () => {
    for (const theme of THEMES) {
      for (const token of source.all(theme)) {
        assert.doesNotMatch(
          token.value,
          /light-dark\(/i,
          `${token.name} kept its pair in ${theme}`,
        );
      }
    }
  });

  it("resolves the whole colour vocabulary conventions §2 names", () => {
    const vocabulary = [
      "ink",
      "ink-2",
      "ink-dim",
      "ink-faint",
      "bg-ground",
      "bg-raised",
      "bg-row",
      "accent",
      "accent-on",
      "rule",
      "rule-strong",
      "focus",
    ];

    for (const theme of THEMES) {
      for (const name of vocabulary) {
        const value = source.require(theme, name, "the token vocabulary").value;
        assert.match(value, /^#[0-9a-f]{6}$/i, `${name} in ${theme} resolved to ${value}`);
      }
    }
  });

  it("follows an alias to the pair it points at", () => {
    /* --blocks-selection-fg is var(--blocks-ink), which is a light-dark().
       This used to specimen --blocks-accent-on, which was an alias for
       --blocks-bg-ground; DECISIONS 20 gave that token its own bridge to
       --primary-foreground, so it is no longer an alias and cannot carry
       this test. Any alias will do — what is under test is that a value
       reaches a pair through a var(), not which token does it. */
    assert.equal(
      source.require("light", "selection-fg", "test").value,
      source.require("light", "ink", "test").value,
    );
    assert.equal(
      source.require("dark", "selection-fg", "test").value,
      source.require("dark", "ink", "test").value,
    );
    assert.notEqual(
      source.require("light", "selection-fg", "test").value,
      source.require("dark", "selection-fg", "test").value,
    );
  });

  it("resolves a bridged token to its measured fallback when the consumer sets nothing", () => {
    /* DECISIONS 20: every bridged colour is
       `var(<their variable>, light-dark(<light>, <dark>))`. The ratios in
       tokens.css describe the fallbacks, so a specimen that could not see
       through the var() would be measuring nothing at all. */
    for (const name of ["bg-ground", "bg-raised", "bg-row", "ink", "ink-faint", "accent", "rule"]) {
      assert.match(
        source.require("light", name, "the bridge").declared,
        /^var\(--[a-z-]+, light-dark\(/,
        `${name} is documented as bridged but is not declared as a var() with a light-dark() fallback`,
      );
      for (const theme of THEMES) {
        assert.match(
          source.require(theme, name, "the bridge").value,
          /^#[0-9a-f]{6}$/i,
          `${name} in ${theme} did not resolve through the bridge to a hex`,
        );
      }
    }
  });

  it("keeps --blocks-focus off the shadcn bridge, which is the one deliberate deviation", () => {
    /* shadcn's --ring is 2.58:1 on their own white background, below the 3:1
       WCAG 1.4.11 asks of a focus indicator. tokens.css records the numbers;
       this asserts the mechanism — no var() at all, so no consumer --ring can
       reach it without the documented one-line opt-in (DECISIONS 20). */
    assert.doesNotMatch(source.require("light", "focus", "the deviation").declared, /var\(/);
    for (const theme of THEMES) {
      const focus = source.require(theme, "focus", "the deviation").value;
      const ground = source.require(theme, "bg-ground", "the deviation").value;
      const row = source.require(theme, "bg-row", "the deviation").value;
      assert.ok(
        contrastHex(focus, ground) >= 3,
        `${theme} focus ring is ${formatRatio(contrastHex(focus, ground))} on the ground plane`,
      );
      assert.ok(
        contrastHex(focus, row) >= 3,
        `${theme} focus ring is ${formatRatio(contrastHex(focus, row))} on the hover plane`,
      );
    }
  });

  it("keeps every meaningful ink at or above 4.5:1 on all three planes, both themes", () => {
    /* The floor conventions §2 will not ship below, asserted rather than
       described — the re-theme moved every plane and every ink at once. */
    for (const theme of THEMES) {
      for (const ink of ["ink", "ink-2", "ink-dim", "ink-faint"]) {
        for (const plane of ["bg-ground", "bg-raised", "bg-row"]) {
          const ratio = contrastHex(
            source.require(theme, ink, "the floor").value,
            source.require(theme, plane, "the floor").value,
          );
          assert.ok(
            ratio >= 4.5,
            `${theme} ${ink} on ${plane} is ${formatRatio(ratio)}, under the 4.5:1 floor`,
          );
        }
      }
    }
  });

  it("does not state the reduced-motion values as the durations", () => {
    for (const theme of THEMES) {
      assert.equal(source.require(theme, "dur-base", "test").value, "200ms");
      assert.equal(source.require(theme, "motion-scale", "test").value, "1");
    }
  });

  it("reads the per-instance accent scope as the root's value, not the brand derivation", () => {
    /* `:where(.blocks-accent-scope)` is not a root scope: its derivation
       applies only to an element carrying --blocks-project-accent. */
    for (const theme of THEMES) {
      assert.equal(
        source.require(theme, "project-accent-safe", "test").value,
        source.require(theme, "accent", "test").value,
      );
    }
  });

  it("keeps the type scale identical in both themes", () => {
    for (const token of source.group("light", "fs", "test")) {
      assert.equal(
        source.require("dark", token.name, "test").value,
        token.value,
        `${token.name} differs by theme`,
      );
    }
  });
});

describe("the ratios tokens.css records", () => {
  const claims = claimsIn(CSS);

  it("finds the claims to check, so this suite cannot pass vacuously", () => {
    assert.ok(
      claims.length >= 30,
      `only ${claims.length} ratio claims were parsed out of the comments`,
    );
  });

  for (const claim of claims) {
    it(`${claim.theme} ${claim.hex} on ${claim.plane} is ${claim.ratio.toFixed(2)}:1`, () => {
      const plane = source.require(claim.theme, claim.plane, "the recorded ratios").value;
      const computed = contrastHex(claim.hex, plane);
      assert.equal(
        Number(computed.toFixed(2)),
        claim.ratio,
        `computed ${computed.toFixed(4)} against the recorded ${claim.ratio}`,
      );
    });
  }

  it("names, for each theme, the hex that theme's half of the declaration resolves to", () => {
    const hexes = new Map<Theme, Set<string>>([
      ["light", new Set()],
      ["dark", new Set()],
    ]);
    for (const theme of THEMES) {
      for (const token of source.all(theme)) {
        if (/^#[0-9a-f]{6}$/i.test(token.value)) hexes.get(theme)?.add(token.value.toLowerCase());
      }
    }

    for (const claim of claims) {
      assert.ok(
        hexes.get(claim.theme)?.has(claim.hex.toLowerCase()),
        `${claim.hex} is documented as a ${claim.theme} value but no ${claim.theme} token resolves to it`,
      );
    }
  });

  /* The pairs whose comments do not take the ramp form above, restated as the
     comment states them. */
  it("agrees with the accent-on and selection pairs", () => {
    const pairs: [Theme, string, string, string][] = [
      ["light", "accent-on", "accent", "17.18:1"],
      ["dark", "accent-on", "accent", "14.23:1"],
      ["light", "ink", "selection-bg", "15.72:1"],
      ["dark", "ink", "selection-bg", "12.10:1"],
    ];

    for (const [theme, fg, bg, expected] of pairs) {
      const ratio = measure(
        readColour(source.require(theme, fg, "test").value, fg),
        readColour(source.require(theme, bg, "test").value, bg),
      ).ratio;
      assert.equal(formatRatio(ratio), expected, `${theme} ${fg} on ${bg}`);
    }
  });

  it("agrees with the raw brand hexes quoted in the accent-scope note", () => {
    assert.equal(
      formatRatio(contrastHex("#4B00FA", source.require("dark", "bg-ground", "t").value)),
      "2.53:1",
    );
    assert.equal(
      formatRatio(contrastHex("#5A47D2", source.require("dark", "bg-ground", "t").value)),
      "3.08:1",
    );
    /* "3.89:1 on the raised plane" — the DARK raised plane, which the
       re-theme moved from #17171a to #171717. The comment does not name the
       theme, which is the one thing about it worth a note rather than a
       correction. */
    assert.equal(
      formatRatio(contrastHex("#D83933", source.require("dark", "bg-raised", "t").value)),
      "3.89:1",
    );
  });
});

describe("the specimens the kit's own docs will render", () => {
  const context = { source };

  it("renders the ink ramp with the ratios tokens.css records", () => {
    const html = renderSpecimen(
      { kind: "colour", group: "ink", on: "bg-raised", use: "text" },
      context,
    );
    assert.ok(html.includes("19.80:1"));
    assert.ok(html.includes("17.18:1"));
    assert.ok(html.includes("4.95:1"));
    assert.ok(html.includes("6.94:1"));
    /* Every kit colour is a literal hex, so nothing is gamut-ambiguous and the
       note does not mention two answers. */
    assert.doesNotMatch(html, /two legal results/);
  });

  it("renders the rules as non-text, which is the grade they are owed", () => {
    const html = renderSpecimen(
      { kind: "colour", group: "rule", on: "bg-ground", use: "non-text" },
      context,
    );
    assert.ok(html.includes("1.26:1"));
    assert.ok(html.includes("below 3:1"));
    assert.ok(!html.includes("AAA"));
  });

  it("renders the type scale with both ends of every clamp", () => {
    const html = renderSpecimen(
      { kind: "type", group: "fs", face: "font-text", lineHeight: "lh-normal", sample: "Sample" },
      context,
    );
    assert.ok(html.includes("1.375rem to 1.75rem, 22px to 28px with the viewport"));
    assert.ok(html.includes("1.875rem to 3rem, 30px to 48px with the viewport"));
    assert.ok(html.includes("2.25rem to 4.25rem, 36px to 68px with the viewport"));
    assert.ok(html.includes("0.6875rem, 11px"));
  });

  it("derives the kit's spacing grid as 4px, which tokens.css also says in prose", () => {
    const html = renderSpecimen({ kind: "space", group: "space" }, context);
    assert.ok(html.includes("whole number of the 4px grid"));
    assert.match(CSS, /A 4px grid expressed in rem/);
  });

  it("puts every token of a group in the ramp, so a new one arrives by itself", () => {
    const html = renderSpecimen(
      { kind: "colour", group: "ink", on: "bg-raised", use: "text" },
      context,
    );
    for (const token of source.group("light", "ink", "test")) {
      assert.ok(html.includes(`var(${token.name})`), `${token.name} is missing from the ramp`);
    }
  });
});
