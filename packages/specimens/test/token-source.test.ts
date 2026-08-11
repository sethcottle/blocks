/*
  The parser, against hand-written CSS whose right answer is obvious by
  reading it.

  The kit's own tokens.css is exercised separately (tokens-css.test.ts) — this
  file is the unit half: one behaviour per fixture, including the shapes that
  have to FAIL, because a parser that quietly returns the wrong value is the
  one failure mode a specimen cannot survive.
*/

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createTokenSource,
  DEFAULT_SCOPES,
  getTokenSource,
  resolveLightDark,
  THEMES,
  type ThemeScopeRule,
} from "../src/token-source.ts";

const kit = (css: string) => createTokenSource({ css, file: "tokens.css" });

describe("scanning", () => {
  it("reads custom properties off a :root block and ignores ordinary ones", () => {
    const source = kit(`:root { --blocks-ink: #111; color: red; --blocks-bg: #fff; }`);
    assert.deepEqual(
      source.all("light").map((token) => token.name),
      ["--blocks-ink", "--blocks-bg"],
    );
  });

  it("keeps source order, which is the order of a ramp", () => {
    const source = kit(`:root { --blocks-ink-faint: #444; --blocks-ink: #111; }`);
    assert.deepEqual(
      source.all("dark").map((token) => token.name),
      ["--blocks-ink-faint", "--blocks-ink"],
    );
  });

  it("keeps the position of a token's FIRST declaration when a later block redeclares it", () => {
    const source = kit(`
      :root { --blocks-a: 1; --blocks-b: 2; }
      [data-theme="dark"] { --blocks-a: 9; }
    `);
    assert.deepEqual(
      source.all("dark").map((token) => `${token.name}=${token.value}`),
      ["--blocks-a=9", "--blocks-b=2"],
    );
  });

  it("survives a clamp(), whose commas are not declaration separators", () => {
    const source = kit(`:root { --blocks-fs-title: clamp(1.375rem, 1.24rem + 0.66vw, 1.75rem); }`);
    assert.equal(
      source.require("light", "fs-title", "test").value,
      "clamp(1.375rem, 1.24rem + 0.66vw, 1.75rem)",
    );
  });

  it("reads a final declaration with no trailing semicolon", () => {
    assert.equal(kit(`:root { --blocks-a: 1 }`).require("light", "a", "test").value, "1");
  });

  it("strips comments, including ones containing braces", () => {
    const source = kit(`
      /* .example { --blocks-fake: 0 } */
      :root { --blocks-real: 1; }
    `);
    assert.deepEqual(
      source.all("light").map((token) => token.name),
      ["--blocks-real"],
    );
  });

  it("does not truncate a block at a nested rule's brace", () => {
    const source = kit(`
      :root {
        --blocks-first: 1;
        & .child { color: red; }
        --blocks-second: 2;
      }
    `);
    assert.deepEqual(
      source.all("light").map((token) => token.name),
      ["--blocks-first", "--blocks-second"],
    );
  });

  /*
    A statement at-rule ends at a semicolon rather than at a block, and the
    scanner used to carry its unterminated prelude onto the NEXT selector —
    which then read as an at-rule, so that rule's declarations were dropped
    and its closing brace popped a phantom. Silently: no error, and the
    remaining rules still rendered, which is the specimen failure that looks
    finished. One case per shape a real token file opens with.
  */
  for (const [shape, statement] of [
    ["@charset", `@charset "utf-8";`],
    ["@import", `@import "reset.css";`],
    ["@namespace", `@namespace svg url(http://www.w3.org/2000/svg);`],
    /* conventions §2 puts exactly this line first in blocks.css. */
    ["@layer order", `@layer blocks.tokens, blocks.base, blocks.components;`],
  ] as const) {
    it(`keeps every rule after a ${shape} statement`, () => {
      const source = kit(
        `${statement}\n:root { --blocks-ink: light-dark(#111, #eee); }\n:root { --blocks-accent: light-dark(#222, #ddd); }`,
      );
      assert.deepEqual(
        source.all("light").map((token) => token.name),
        ["--blocks-ink", "--blocks-accent"],
      );
      assert.equal(source.require("dark", "ink", "test").value, "#eee");
    });
  }

  it("keeps the one rule of a file whose only opening is a statement at-rule", () => {
    const source = kit(`@import "reset.css";\n:root { --blocks-ink: light-dark(#000, #fff); }`);
    assert.equal(source.require("light", "ink", "test").value, "#000");
  });

  it("still reads a block at-rule, which ends in a brace rather than a semicolon", () => {
    const source = kit(
      `@layer blocks.tokens { :root { --blocks-a: 1; } }\n:root { --blocks-b: 2; }`,
    );
    assert.deepEqual(
      source.all("light").map((token) => token.name),
      ["--blocks-a", "--blocks-b"],
    );
  });

  it("flattens a declaration wrapped over several lines without editing a quoted name", () => {
    const source = kit(
      `:root {\n  --blocks-font-text:\n    system-ui,\n    "Segoe  UI",\n    sans-serif;\n}`,
    );
    assert.equal(
      source.require("light", "font-text", "test").value,
      'system-ui, "Segoe  UI", sans-serif',
    );
  });
});

describe("var() substitution", () => {
  it("resolves a plain reference", () => {
    const source = kit(`:root { --blocks-a: #111; --blocks-b: var(--blocks-a); }`);
    assert.equal(source.require("light", "b", "test").value, "#111");
  });

  it("resolves a reference declared LATER in the file", () => {
    const source = kit(`:root { --blocks-b: var(--blocks-a); --blocks-a: #111; }`);
    assert.equal(source.require("light", "b", "test").value, "#111");
  });

  it("resolves two references in one value without swallowing the first", () => {
    /* The greedy-regex bug this exists to prevent: `var\\(([^)]*)\\)` reads
       this as one reference to --blocks-dur with ") var(--blocks-ease" for a
       fallback. */
    const source = kit(`
      :root {
        --blocks-dur: 120ms;
        --blocks-ease: steps(3, end);
        --blocks-transition-snap: var(--blocks-dur) var(--blocks-ease);
      }
    `);
    assert.equal(source.require("light", "transition-snap", "test").value, "120ms steps(3, end)");
  });

  it("uses the fallback when the referenced token does not exist", () => {
    const source = kit(`:root { --blocks-font: var(--blocks-face, Georgia, serif); }`);
    assert.equal(source.require("light", "font", "test").value, "Georgia, serif");
  });

  it("prefers a declaration over the fallback", () => {
    const source = kit(
      `:root { --blocks-face: Inter; --blocks-font: var(--blocks-face, Georgia); }`,
    );
    assert.equal(source.require("light", "font", "test").value, "Inter");
  });

  it("leaves an unresolvable reference in place rather than inventing a value", () => {
    const source = kit(`:root { --blocks-a: var(--blocks-missing); }`);
    assert.equal(source.require("light", "a", "test").value, "var(--blocks-missing)");
  });

  it("refuses a reference cycle, naming the file", () => {
    assert.throws(
      () => kit(`:root { --blocks-a: var(--blocks-b); --blocks-b: var(--blocks-a); }`),
      /refers to itself.*tokens\.css/s,
    );
  });
});

describe("light-dark()", () => {
  it("takes the first argument for light and the second for dark", () => {
    const source = kit(`:root { --blocks-ink: light-dark(#16161a, #ededef); }`);
    assert.equal(source.require("light", "ink", "test").value, "#16161a");
    assert.equal(source.require("dark", "ink", "test").value, "#ededef");
  });

  it("resolves a pair reached through two levels of var()", () => {
    const source = kit(`
      :root {
        --blocks-bg-ground: light-dark(#fbfbfa, #0a0a0b);
        --blocks-accent-on: var(--blocks-bg-ground);
        --blocks-alias: var(--blocks-accent-on);
      }
    `);
    assert.equal(source.require("light", "alias", "test").value, "#fbfbfa");
    assert.equal(source.require("dark", "alias", "test").value, "#0a0a0b");
  });

  it("keeps the declared value with the pair still in it", () => {
    const source = kit(`:root { --blocks-ink: light-dark(#111, #eee); }`);
    assert.equal(source.require("light", "ink", "test").declared, "light-dark(#111, #eee)");
  });

  it("resolves a pair nested inside another function", () => {
    assert.equal(
      resolveLightDark("1px solid light-dark(#111, #eee)", "dark", "tokens.css"),
      "1px solid #eee",
    );
  });

  it("resolves several pairs in one value", () => {
    assert.equal(
      resolveLightDark("light-dark(a, b) light-dark(c, d)", "light", "tokens.css"),
      "a c",
    );
  });

  it("does not split on a comma inside a nested function", () => {
    assert.equal(
      resolveLightDark("light-dark(rgb(1, 2, 3), rgb(4, 5, 6))", "dark", "tokens.css"),
      "rgb(4, 5, 6)",
    );
  });

  it("leaves a value with no pair untouched", () => {
    assert.equal(resolveLightDark("#111", "dark", "tokens.css"), "#111");
  });

  for (const [value, pattern] of [
    ["light-dark(#111)", /names one colour where the function takes two/],
    ["light-dark(#111, #222, #333)", /more than two arguments/],
    ["light-dark(#111, )", /empty half/],
    ["light-dark(#111, #222", /unbalanced/],
  ] as const) {
    it(`refuses ${value}`, () => {
      assert.throws(
        () => resolveLightDark(value, "light", "tokens.css", "--blocks-x"),
        (error: Error) => {
          assert.match(error.message, pattern);
          assert.match(error.message, /--blocks-x/);
          assert.match(error.message, /tokens\.css/);
          return true;
        },
      );
    });
  }
});

describe("theme scopes", () => {
  const css = `
    :where(:root, .blocks) { --blocks-a: base; --blocks-dur: 200ms; }
    @media (prefers-color-scheme: light) { :root { --blocks-a: from-light-query; } }
    [data-theme="dark"] { --blocks-a: from-dark-attribute; }
    @media (prefers-reduced-motion: reduce) { :root { --blocks-dur: 0s; } }
    .unrelated { --blocks-a: never; }
  `;

  it("routes each block to the theme its selector or at-rule names", () => {
    const source = kit(css);
    assert.equal(source.require("light", "a", "test").value, "from-light-query");
    assert.equal(source.require("dark", "a", "test").value, "from-dark-attribute");
  });

  it("ignores the reduced-motion block, so a duration is not stated as its exception", () => {
    assert.equal(kit(css).require("light", "dur", "test").value, "200ms");
  });

  it("ignores a block whose selector matches no rule", () => {
    const source = kit(`:root { --blocks-a: 1; } .unrelated { --blocks-b: 2; }`);
    assert.equal(source.find("light", "b"), undefined);
  });

  it("does not treat a `.blocks-`-prefixed class as the root scope", () => {
    /* Measured on the kit's own file: `\\.blocks\\b` also matches
       `.blocks-accent-scope`, whose per-instance derivation would then
       override the root declaration. */
    const source = kit(`
      :where(:root, .blocks) { --blocks-safe: var(--blocks-accent); --blocks-accent: #111; }
      :where(.blocks-accent-scope) { --blocks-safe: oklch(from #111 min(l, 0.5) c h); }
    `);
    assert.equal(source.require("light", "safe", "test").value, "#111");
  });

  it("tests scope rules in order, first match wins", () => {
    const scopes: readonly ThemeScopeRule[] = [
      { selector: /\.brand-dark/, scope: "dark" },
      { selector: /:root/, scope: "both" },
    ];
    const source = createTokenSource({
      css: `:root.brand-dark { --blocks-a: dark-only; } :root { --blocks-b: both; }`,
      scopes,
    });
    assert.equal(source.find("light", "a"), undefined);
    assert.equal(source.require("dark", "a", "test").value, "dark-only");
    assert.equal(source.require("light", "b", "test").value, "both");
  });

  it("ships defaults that understand the three cascades in the wild", () => {
    assert.equal(DEFAULT_SCOPES.length, 6);
    assert.equal(DEFAULT_SCOPES[0]?.scope, "ignore");
    assert.equal(DEFAULT_SCOPES.at(-1)?.scope, "both");
  });
});

describe("the public reads", () => {
  const source = kit(`
    :root {
      --blocks-ink: #111;
      --blocks-ink-2: #222;
      --blocks-ink-faint: #444;
      --blocks-inkwell: #555;
      --blocks-space-0: 0;
    }
  `);

  it("collects a group by prefix, stopping at the name boundary", () => {
    assert.deepEqual(
      source.group("light", "ink", "test").map((token) => token.name),
      ["--blocks-ink", "--blocks-ink-2", "--blocks-ink-faint"],
    );
  });

  it("accepts a fully qualified name as well as a short one", () => {
    assert.equal(source.require("light", "ink", "test").name, "--blocks-ink");
    assert.equal(source.require("light", "--blocks-ink", "test").name, "--blocks-ink");
  });

  it("fails a missing token with the file, the theme, and what to do", () => {
    assert.throws(
      () => source.require("light", "nope", "<ColourRamp />"),
      (error: Error) => {
        assert.match(error.message, /--blocks-nope/);
        assert.match(error.message, /tokens\.css/);
        assert.match(error.message, /light theme/);
        assert.match(error.message, /<ColourRamp \/>/);
        return true;
      },
    );
  });

  it("fails an empty group rather than rendering an empty box", () => {
    assert.throws(
      () => source.group("light", "nope", "<ColourRamp />"),
      /declares no token starting with/,
    );
  });

  it("fails a file that parsed to nothing", () => {
    assert.throws(
      () => kit(`.nothing { color: red; }`),
      (error: Error) => {
        assert.match(error.message, /No custom properties were found/);
        assert.match(error.message, /looks finished/);
        return true;
      },
    );
  });

  it("supports a consumer with no namespace", () => {
    const plain = createTokenSource({ css: `:root { --ink: #111; }`, prefix: "--" });
    assert.equal(plain.require("light", "ink", "test").value, "#111");
    assert.equal(plain.qualify("ink"), "--ink");
  });

  it("lists light before dark, the order light-dark() writes them", () => {
    assert.deepEqual([...THEMES], ["light", "dark"]);
  });
});

describe("memoisation", () => {
  it("returns the same source for the same text and configuration", () => {
    const css = `:root { --blocks-a: 1; }`;
    assert.equal(getTokenSource({ css, file: "a.css" }), getTokenSource({ css, file: "a.css" }));
  });

  it("does not share an entry between two different files", () => {
    assert.notEqual(
      getTokenSource({ css: `:root { --blocks-a: 1; }`, file: "a.css" }),
      getTokenSource({ css: `:root { --blocks-a: 2; }`, file: "a.css" }),
    );
  });

  it("keeps ONE entry per file, so an edited file replaces its own", () => {
    const first = `:root { --blocks-a: 1; }`;
    const second = `:root { --blocks-a: 2; }`;

    const one = getTokenSource({ css: first, file: "edit.css" });
    assert.equal(getTokenSource({ css: first, file: "edit.css" }), one);

    getTokenSource({ css: second, file: "edit.css" });

    /* Asking for the first text again re-parses rather than answering from a
       kept entry, which is the observable half of the entry having been
       replaced: node.ts re-reads on every call, so a cache that kept every
       version would hold every save of a token file for the life of a dev
       server. */
    assert.notEqual(getTokenSource({ css: first, file: "edit.css" }), one);
  });

  it("does not share an entry across configurations", () => {
    const css = `:root { --blocks-a: 1; }`;
    assert.notEqual(getTokenSource({ css, file: "a.css" }), getTokenSource({ css, file: "b.css" }));
    assert.notEqual(
      getTokenSource({ css, file: "a.css" }),
      getTokenSource({ css, file: "a.css", prefix: "--" }),
    );
  });
});
