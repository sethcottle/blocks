/*
  @blocks-md/specimens — a token file, read as data.

  THE WHOLE POINT OF THE SPECIMENS IS THAT THEY CANNOT DRIFT, and that is only
  true if there is exactly one place the values come from. So nothing in this
  package ever writes a hex, a rem, or a ratio. The specimen reads the same
  file the browser reads, and the swatch is painted with `var(--token)` rather
  than with the value this file parsed, so the two halves cannot disagree even
  if the parser is wrong: the printed number would be wrong and VISIBLY wrong,
  next to the colour it claims to describe.

  WHAT IS PARSED, and what is deliberately not.

  This is a block scanner, not a CSS parser. It walks the file tracking brace
  depth, keeps the prelude before each `{`, and splits declarations on `;` at
  paren depth zero so a `clamp(1.375rem, 1.24rem + 0.66vw, 1.75rem)` survives
  intact. It understands three things about a block: which at-rules it sits
  inside, what its selector says, and what custom properties it declares.
  Everything else in the file is ignored, including every ordinary property.

  THEME RESOLUTION, AND THE ONE THING THAT HAD TO BE GENERALISED.

  The source system this ports from resolved themes by hard-coding its own
  cascade: dark as the unconditional `:root` default, `[data-theme='light']`
  and `[data-theme='dark']` overrides, `prefers-color-scheme` branches. The
  audit named that "the concentrated generalization cost", and it is: a kit
  cannot know a consumer's theme plumbing.

  Two mechanisms now, both configurable, and the kit's own token file uses the
  second one exclusively:

  1. BLOCK SCOPES. Each block resolves to `both`, `light`, `dark`, or
     `ignore`, by the first matching rule in `scopes` (DEFAULT_SCOPES below).
     A consumer with a `[data-theme]` cascade passes their own rules; the
     defaults already understand both that pattern and `prefers-color-scheme`.

  2. `light-dark()`. DECISIONS entry 3 made this the kit's only theming
     mechanism — one declaration carrying both values, with `color-scheme`
     deciding — so the kit's tokens.css has exactly ONE scope and every colour
     forks inside its value rather than across selectors. Resolution happens
     after `var()` substitution, at any nesting depth, and a malformed pair is
     a build error naming the token.

  Reduced motion is ignored by default, and that is not an optimisation: the
  reduced-motion block reassigns every duration token to zero, and a specimen
  that resolved `--blocks-dur-base` to `0s` for every reader would be stating
  the exception as the rule. It is also the one place this model is knowingly
  lossy — a token has one value per theme here, and a duration has two — which
  is why no motion specimen ships. One would need a third axis rather than a
  fourth scope.

  READING THE FILE. This module takes CSS as a string and has no I/O, so it
  runs anywhere and is testable without a filesystem. `node.ts` supplies the
  file-reading convenience; a Vite/Astro consumer can instead pass
  `import tokens from "@blocks-md/core/styles/tokens.css?raw"`, which makes
  the token file a tracked dependency of the page that specimens it — edit
  tokens.css and the page rebuilds.
*/

export type Theme = "light" | "dark";

/** Light first, the way `light-dark()` writes it. */
export const THEMES: readonly Theme[] = ["light", "dark"];

export interface Token {
  /** With the leading dashes, exactly as the token file writes it. */
  name: string;
  /** The declared value, with `var()` and `light-dark()` still in it. */
  declared: string;
  /** The declared value resolved for one theme. */
  value: string;
}

/** What a block contributes to. */
export type Scope = "both" | Theme | "ignore";

/**
 * One theme-resolution rule, tested against a block.
 *
 * `atRule` matches the joined preludes of every at-rule the block sits inside
 * (outermost first); `selector` matches the block's own selector text. A rule
 * with both must match both. Rules are tested in order and the first match
 * wins, so a `[data-theme='dark']` rule has to precede a `:root` rule — the
 * dark palette in a triple-selector system is usually declared as
 * `:root, :root[data-theme='dark']`, which would otherwise read as
 * theme-neutral.
 */
export interface ThemeScopeRule {
  atRule?: RegExp;
  selector?: RegExp;
  scope: Scope;
}

/**
 * The default cascade: the kit's own, plus the two patterns every other
 * system in the wild uses, so a consumer usually configures nothing.
 *
 * Order is the contract. Reduced motion is discarded first, media-query
 * themes next, attribute themes after that, and the theme-neutral root last,
 * because the root selector also appears in the attribute-scoped rules.
 */
export const DEFAULT_SCOPES: readonly ThemeScopeRule[] = [
  { atRule: /prefers-reduced-motion/, scope: "ignore" },
  { atRule: /prefers-color-scheme\s*:\s*light/, scope: "light" },
  { atRule: /prefers-color-scheme\s*:\s*dark/, scope: "dark" },
  { selector: /\[data-theme\s*=\s*['"]?light['"]?\s*[iIsS]?\s*\]/, scope: "light" },
  { selector: /\[data-theme\s*=\s*['"]?dark['"]?\s*[iIsS]?\s*\]/, scope: "dark" },
  /*
    The kit's own root scope is `:where(:root, .blocks)` (conventions §2). The
    negative lookaheads are load-bearing rather than pedantic: `\.blocks\b`
    also matches `.blocks-accent-scope`, the per-instance block further down
    tokens.css, and picking that up resolves --blocks-project-accent-safe to
    the relative-colour form that only exists on an element carrying a brand
    colour. Measured on the kit's own file before the lookahead went in.
  */
  { selector: /(?::root|\.blocks)(?![\w-])/, scope: "both" },
];

export interface TokenSourceOptions {
  /** The token file's text. The only required input. */
  css: string;
  /**
   * A display path for error messages — whatever an author would open. The
   * guard messages in this kit name a file the author can find (DECISIONS
   * entry 7), and this package cannot know a consumer's layout.
   */
  file?: string;
  /** Theme-resolution rules, first match wins. Defaults to DEFAULT_SCOPES. */
  scopes?: readonly ThemeScopeRule[];
  /**
   * The namespace every group and token name is written under, so a call site
   * says `group="ink"` rather than `group="blocks-ink"`. The kit namespaces
   * every token `--blocks-*` (conventions §2); a consumer with no namespace
   * passes `"--"`.
   */
  prefix?: string;
}

export interface TokenSource {
  /** The display path, for messages. */
  readonly file: string;
  /** The configured namespace, with its leading dashes. */
  readonly prefix: string;
  /** Every token declared for a theme, in source order. */
  all(theme: Theme): readonly Token[];
  /**
   * The token, or undefined.
   *
   * For the handful of reads whose absence is a legal answer rather than an
   * author mistake — everything a specimen PRINTS goes through `require`, so
   * a missing token is still a build error with a message.
   */
  find(theme: Theme, name: string): Token | undefined;
  /** The token, or a build failure naming the file to open. */
  require(theme: Theme, name: string, why: string): Token;
  /** Every token whose name begins with the group prefix, in source order. */
  group(theme: Theme, group: string, why: string): readonly Token[];
  /** `--blocks-ink` for `"ink"`. Exported so an emitter can print the real name. */
  qualify(name: string): string;
}

/* --------------------------------------------------------------------------
   THE SCANNER
   -------------------------------------------------------------------------- */

interface Block {
  /** The at-rule preludes this block sits inside, outermost first. */
  atRules: string[];
  selector: string;
  /** Custom property declarations only, in source order. */
  decls: [name: string, value: string][];
}

/** Comments carry the measured ratios and none of the values. */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * Splits a declaration list on `;` at paren depth zero, so `clamp()`
 * survives, and skips whole nested rules.
 *
 * NESTED RULES ARE DISCARDED, NOT FLATTENED, and it is the declaration AFTER
 * one that makes this matter. A `& .child { color: red }` in the middle of a
 * token block leaves the next chunk beginning `}`, which stops looking like a
 * custom property, and the declaration after a nested rule silently
 * disappears from the specimen. Discarding is also the semantically right
 * answer: a custom property declared inside a nested rule applies to the
 * nested selector, not to the block that contains it.
 */
function splitDeclarations(body: string): [string, string][] {
  const out: [string, string][] = [];
  let depth = 0;
  let braces = 0;
  let start = 0;

  const push = (chunk: string) => {
    const text = chunk.trim();
    if (!text.startsWith("--")) return;

    /* The first colon separates the two, and a value may contain more of
       them: `var(--x, url(a:b))` is legal. */
    const colon = text.indexOf(":");
    if (colon === -1) return;

    out.push([text.slice(0, colon).trim(), text.slice(colon + 1).trim()]);
  };

  for (let i = 0; i < body.length; i += 1) {
    const char = body[i];
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "{") {
      /* The prelude of a nested rule is not a declaration, and neither is
         anything inside it. */
      if (braces === 0) start = i;
      braces += 1;
    } else if (char === "}") {
      braces -= 1;
      if (braces <= 0) {
        braces = 0;
        start = i + 1;
      }
    } else if (char === ";" && depth === 0 && braces === 0) {
      push(body.slice(start, i));
      start = i + 1;
    }
  }

  /* A block whose last declaration has no trailing semicolon. Relying on the
     file always writing one would be relying on formatting. */
  push(body.slice(start));

  return out;
}

/**
 * Every style rule in the file, with the at-rules it sits inside.
 *
 * A style rule's body runs to its matching `}`, counted, so a consumer file
 * using CSS nesting inside a token block is neither truncated at the first
 * inner brace nor credited with the nested rule's own declarations —
 * splitDeclarations skips those.
 *
 * A prelude ended by a semicolon rather than by a brace is a statement
 * at-rule (`@import`, `@charset`, `@layer a, b;`) and is discarded on the
 * spot; the loop records what leaving it to solder onto the next selector
 * used to cost.
 *
 * What this is NOT is a CSS parser: nothing
 * here understands strings, escapes, or `url()` bodies, because a token file
 * does not contain a brace inside one and the alternative is a parser as a
 * dependency.
 */
function scan(css: string): Block[] {
  const blocks: Block[] = [];
  const atRules: string[] = [];
  let prelude = "";

  for (let i = 0; i < css.length; i += 1) {
    const char = css[i];

    if (char === "{") {
      const head = prelude.trim();
      prelude = "";

      if (head.startsWith("@")) {
        atRules.push(head);
        continue;
      }

      let depth = 1;
      let end = css.length;
      for (let j = i + 1; j < css.length; j += 1) {
        if (css[j] === "{") depth += 1;
        else if (css[j] === "}") {
          depth -= 1;
          if (depth === 0) {
            end = j;
            break;
          }
        }
      }

      blocks.push({
        atRules: [...atRules],
        selector: head,
        decls: splitDeclarations(css.slice(i + 1, end)),
      });
      i = end;
      continue;
    }

    if (char === "}") {
      atRules.pop();
      prelude = "";
      continue;
    }

    /*
      A STATEMENT AT-RULE ENDS HERE, AND FORGETTING THAT LOSES TOKENS SILENTLY.

      `@import "reset.css";`, `@charset "utf-8";`, `@namespace …;` and the
      layer-order statement conventions §2 puts first in blocks.css
      (`@layer blocks.tokens, blocks.base, blocks.components;`) all end at a
      semicolon rather than at a block. Without this the unterminated prelude
      was glued onto the NEXT selector, the glued head began with `@`, and it
      was pushed as a block at-rule — so that style rule's declarations were
      never collected and its closing `}` popped the phantom at-rule instead.
      A file whose only ordinary opening is `@import` lost its whole first
      rule and said nothing about it, which is the failure this module exists
      not to have (see the empty-file refusal below: a ramp missing three of
      four rows is worse than an empty one, because it still looks finished).

      No paren-depth bookkeeping: a selector cannot contain a semicolon, so
      the only `;` this loop can reach is one ending a statement whose prelude
      is being discarded anyway — a declaration's semicolon never arrives
      here, because a style rule's body is jumped over with `i = end`.
    */
    if (char === ";") {
      prelude = "";
      continue;
    }

    prelude += char;
  }

  return blocks;
}

/* --------------------------------------------------------------------------
   THEME RESOLUTION
   -------------------------------------------------------------------------- */

function scopeOf(block: Block, scopes: readonly ThemeScopeRule[]): Scope {
  const at = block.atRules.join(" ");

  for (const rule of scopes) {
    if (rule.atRule && !rule.atRule.test(at)) continue;
    if (rule.selector && !rule.selector.test(block.selector)) continue;
    if (!rule.atRule && !rule.selector) continue;
    return rule.scope;
  }

  return "ignore";
}

/** The first comma at paren depth zero, or -1. */
function topLevelComma(text: string): number {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) return i;
  }
  return -1;
}

/** The index of the `)` closing the `(` at `open`, or -1. */
function closingParen(value: string, open: number): number {
  let depth = 0;
  for (let i = open; i < value.length; i += 1) {
    if (value[i] === "(") depth += 1;
    else if (value[i] === ")") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Substitutes `var()` against the map being built.
 *
 * BALANCED, NOT A REGEX, and that is a fix rather than a preference. The
 * obvious `var\(([^)]*)\)` cannot see a nested reference, and the obvious
 * greedy repair runs past the end of the first one: tokens.css declares
 * `--blocks-transition-snap: var(--blocks-dur-fast) var(--blocks-ease-snap)`,
 * and a greedy match reads that as a single reference to `--blocks-dur-fast`
 * with `) var(--blocks-ease-snap` for a fallback. So the closing paren is
 * found by counting depth, which is the same reason splitDeclarations counts
 * rather than splitting.
 *
 * Only the two shapes a token file uses: a bare reference, and a reference
 * with a fallback. A reference to something declared later in the file
 * resolves too, because this runs after every block has been collected rather
 * than as each declaration is read.
 */
function substitute(
  value: string,
  declared: Map<string, string>,
  file: string,
  seen: string[],
): string {
  let out = "";
  let i = 0;

  while (i < value.length) {
    const at = value.indexOf("var(", i);
    if (at === -1) {
      out += value.slice(i);
      break;
    }

    out += value.slice(i, at);

    const end = closingParen(value, at + 3);

    if (end === -1) {
      /* Unbalanced. Nothing to substitute, and the browser would drop the
         declaration too, so pass it through rather than inventing a value. */
      out += value.slice(at);
      break;
    }

    const inside = value.slice(at + 4, end);
    const comma = topLevelComma(inside);
    const name = (comma === -1 ? inside : inside.slice(0, comma)).trim();
    const fallback = comma === -1 ? undefined : inside.slice(comma + 1).trim();

    if (seen.includes(name)) {
      throw new Error(
        `${name} refers to itself through ${seen.join(" then ")}, so it has no value to specimen. Break the cycle in ${file}.`,
      );
    }

    const target = declared.get(name);

    if (target !== undefined) {
      out += substitute(target, declared, file, [...seen, name]);
    } else if (fallback !== undefined) {
      /* No declaration, so the fallback is what the browser paints. Token
         files use this for font stacks, where the fallback is the point. */
      out += substitute(fallback, declared, file, seen);
    } else {
      out += value.slice(at, end + 1);
    }

    i = end + 1;
  }

  return out;
}

/**
 * Resolves every `light-dark()` in a value for one theme, at any depth.
 *
 * THIS IS THE HALF THE SOURCE SYSTEM DID NOT NEED. Its themes forked across
 * selectors, so a value was already one colour by the time it was read. The
 * kit's fork is inside the value (DECISIONS entry 3), so it is resolved here,
 * after `var()` substitution — a token can reach a `light-dark()` through
 * three levels of indirection (`--blocks-accent-on` → `--blocks-bg-ground` →
 * the pair), and only the substituted string has it.
 *
 * A pair with the wrong number of arguments is a build error rather than a
 * silent first-argument-wins, because the browser drops the whole declaration
 * in that case: a specimen that printed a colour there would be describing a
 * paint the reader never gets.
 */
export function resolveLightDark(
  value: string,
  theme: Theme,
  file: string,
  name = "A value",
): string {
  const at = value.toLowerCase().indexOf("light-dark(");
  if (at === -1) return value;

  /* Not a function call when the previous character is part of an identifier:
     `--my-light-dark(` is not a thing, but `--x: a-light-dark(1)` could be. */
  const before = at > 0 ? value[at - 1] : "";
  if (before && /[\w-]/.test(before)) {
    const rest = resolveLightDark(value.slice(at + 11), theme, file, name);
    return value.slice(0, at + 11) + rest;
  }

  const open = at + "light-dark".length;
  const end = closingParen(value, open);
  if (end === -1) {
    throw new Error(
      `${name} in ${file} has an unbalanced light-dark(). The browser drops a declaration it cannot parse, so this token paints nothing at all.`,
    );
  }

  const inside = value.slice(open + 1, end);
  const comma = topLevelComma(inside);

  if (comma === -1) {
    throw new Error(
      `${name} in ${file} declares light-dark(${inside.trim()}), which names one colour where the function takes two. Write both, light first: light-dark(<light>, <dark>).`,
    );
  }

  const light = inside.slice(0, comma).trim();
  const dark = inside.slice(comma + 1).trim();

  if (topLevelComma(dark) !== -1) {
    throw new Error(
      `${name} in ${file} declares light-dark(${inside.trim()}), which has more than two arguments. The function takes exactly two, light first.`,
    );
  }
  if (light === "" || dark === "") {
    throw new Error(
      `${name} in ${file} declares light-dark(${inside.trim()}) with an empty half, so one theme has no value.`,
    );
  }

  const chosen = resolveLightDark(theme === "light" ? light : dark, theme, file, name);
  const after = resolveLightDark(value.slice(end + 1), theme, file, name);

  return value.slice(0, at) + chosen + after;
}

/* --------------------------------------------------------------------------
   THE SOURCE
   -------------------------------------------------------------------------- */

function build(
  theme: Theme,
  blocks: Block[],
  scopes: readonly ThemeScopeRule[],
  file: string,
): Token[] {
  const declared = new Map<string, string>();
  /* Source order, and the first declaration wins the position. A token
     redeclared in a theme block keeps the place its neutral declaration gave
     it, which is what makes a ramp read in the order the file writes it. */
  const order: string[] = [];

  for (const block of blocks) {
    const scope = scopeOf(block, scopes);
    if (scope === "ignore" || (scope !== "both" && scope !== theme)) continue;

    for (const [name, value] of block.decls) {
      if (!declared.has(name)) order.push(name);
      declared.set(name, value);
    }
  }

  return order.map((name) => {
    const decl = declared.get(name) as string;
    /* A declaration wrapped over several lines (the font stacks are) carries
       its indentation into the value, and the value gets printed. Only the
       line breaks and the indentation around them collapse — never the
       spacing inside a line, which would edit a quoted font name. */
    const flatten = (text: string) => text.replace(/\s*\n\s*/g, " ").trim();
    const substituted = substitute(decl, declared, file, [name]);
    return {
      name,
      declared: flatten(decl),
      value: flatten(resolveLightDark(substituted, theme, file, name)),
    };
  });
}

const DEFAULT_FILE = "the token file";

/**
 * Reads a token file into one list of resolved tokens per theme.
 *
 * Pure: give it the same string twice and it answers the same way twice, with
 * no filesystem and no globals. `node.ts` has the file-reading convenience.
 */
export function createTokenSource(options: TokenSourceOptions): TokenSource {
  const file = options.file ?? DEFAULT_FILE;
  const prefix = options.prefix ?? "--blocks-";
  const scopes = options.scopes ?? DEFAULT_SCOPES;

  const blocks = scan(stripComments(options.css));

  const tokens: Record<Theme, Token[]> = {
    light: build("light", blocks, scopes, file),
    dark: build("dark", blocks, scopes, file),
  };

  /* A file that parsed to nothing would silently produce empty specimens,
     which is the one failure this system must not have: an empty box is a
     page that looks finished (conventions §8). */
  for (const theme of THEMES) {
    if (tokens[theme].length === 0) {
      throw new Error(
        [
          `No custom properties were found in ${file} for the ${theme} theme.`,
          "A specimen reads that file and nothing else, so this would have rendered an empty box that looks finished.",
          "Check that the file is the one you meant, and that its theme scopes match the `scopes` option — the defaults understand `:root`/`.blocks`, `[data-theme]`, and `prefers-color-scheme`.",
        ].join(" "),
      );
    }
  }

  const qualify = (name: string): string => (name.startsWith("--") ? name : `${prefix}${name}`);

  return {
    file,
    prefix,
    qualify,
    all: (theme) => tokens[theme],
    find(theme, name) {
      const full = qualify(name);
      return tokens[theme].find((entry) => entry.name === full);
    },
    require(theme, name, why) {
      const full = qualify(name);
      const token = tokens[theme].find((entry) => entry.name === full);
      if (token) return token;

      throw new Error(
        [
          `${why} asks for ${full}, which ${file} does not declare for the ${theme} theme.`,
          "Check the spelling, or add the token to the file first.",
          "A specimen reads that file and nothing else, so a token it cannot find is a token the page would have rendered as an empty row.",
        ].join(" "),
      );
    },
    group(theme, group, why) {
      const full = qualify(group);
      const found = tokens[theme].filter(
        (token) => token.name === full || token.name.startsWith(`${full}-`),
      );

      if (found.length === 0) {
        throw new Error(
          [
            `${why} asks for the "${group}" group, and ${file} declares no token starting with ${full}.`,
            `A group is a prefix on a custom property name: "ink" collects ${prefix}ink, ${prefix}ink-2, ${prefix}ink-dim, and ${prefix}ink-faint.`,
            "Check the spelling, or name the tokens explicitly instead.",
          ].join(" "),
        );
      }

      return found;
    },
  };
}

/* --------------------------------------------------------------------------
   MEMOISATION

   A docs page renders several specimens from one file, and each one asks for
   a source. Parsing per specimen is wasted work at build time and, worse,
   throws the same error several times for one mistake.

   ONE ENTRY PER FILE, NOT ONE PER VERSION OF A FILE. The key is what
   IDENTIFIES a source — the display path, the namespace, the scope rules —
   and the text is held beside the entry and compared. An edited file
   replaces its own entry rather than adding one, which is what keeps a dev
   server (node.ts re-reads the file on every call, deliberately) from
   accumulating every save of tokens.css for the life of the process: each
   held entry is a whole source string plus two resolved token lists.

   What a caller can observe is unchanged: the same text and configuration
   answer with the same instance, changed text re-parses, and two different
   files never share an entry. Two different TEXTS under one display path —
   a page reading two unnamed sources — simply take turns, which costs a
   re-parse and cannot return a stale answer.

   The cap is belt and braces for a consumer that walks many token files. The
   map is insertion-ordered and a hit is re-inserted, so the first key is the
   least recently used one.
   -------------------------------------------------------------------------- */

interface CacheEntry {
  css: string;
  source: TokenSource;
}

const CACHE_LIMIT = 8;

const cache = new Map<string, CacheEntry>();

export function getTokenSource(options: TokenSourceOptions): TokenSource {
  const scopes = options.scopes ?? DEFAULT_SCOPES;
  const key = [
    options.file ?? DEFAULT_FILE,
    options.prefix ?? "--blocks-",
    scopes
      .map((rule) => `${rule.atRule?.source ?? ""}|${rule.selector?.source ?? ""}|${rule.scope}`)
      .join(";"),
  ].join(" ");

  const hit = cache.get(key);
  if (hit && hit.css === options.css) {
    /* Re-inserted so the freshest entry is last and the first key is always
       the least recently used one. */
    cache.delete(key);
    cache.set(key, hit);
    return hit.source;
  }

  /* Parsed before the entry is touched: a file that refuses to parse leaves
     no entry behind, so the next call fails the same way rather than
     answering from a half-written cache. */
  const source = createTokenSource(options);

  cache.delete(key);
  cache.set(key, { css: options.css, source });

  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    cache.delete(oldest.value);
  }

  return source;
}
