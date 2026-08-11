/*
  @blocks-md/specimens — the one place a specimen's HTML is written.

  WHY A STRING EMITTER AND NOT THREE .astro TEMPLATES. Most components in this
  kit are authored twice: the skin for component-capable pipelines, and hand
  written HTML for plain markdown, with a guard checking the hand written half
  kept its parts. That works because a callout's content is what the author
  typed. It does not work here, because a specimen's content is DERIVED: a
  ratio is not something an author can be trusted to retype, and the whole
  claim of this package is that the number cannot be wrong.

  So the two paths do not merely agree, they are the same function. The
  `.astro` components hand their props to this emitter and print what comes
  back. `assertSpecimenMarkup` (guards.ts) reads the `data-` attributes off a
  block an author pasted, calls the same emitter with them, and refuses the
  build if the two do not match. There is no second implementation to drift,
  and a stale block is a failed build with the current block in the message.

  MARKDOWN CONSTRAINS THE OUTPUT, and it is not a formatting preference.
  CommonMark ends an HTML block at the first blank line, and everything after
  it is parsed as Markdown again, which would wrap half a specimen in stray
  paragraphs. So nothing here may emit a blank line. Indentation is free,
  because the guard compares whitespace-normalised strings, but a blank line
  is not — including one arriving inside author text, which is why a caption
  or a sample containing one is refused rather than quietly reflowed
  (assertNoBlankLine below; editing an author's words is what the kit's
  guards exist not to do).

  WHITESPACE IS LOAD BEARING IN ONE DIRECTION, and this is the invariant to
  read before touching the guard. normalise() (guards.ts) maps a run of one or
  more whitespace characters to exactly one space, and no whitespace to none.
  So it erases run LENGTH — which CSS white-space collapsing erases anyway —
  and preserves the PRESENCE or absence of whitespace between two tags. A
  reindented paste still matches; a paste that lost the space in the middle of
  a sentence does not; and a paste that gained whitespace where the emitter
  wrote none is refused.

  That last one has to keep being true. Only ONE of the three places two
  elements sit adjacent with no text between them is a flex container (the
  tile and the `<code>` inside `.blocks-specimen-swatch__id`). The other two
  are the per-theme span pairs written by perTheme, and they sit in plain
  inline formatting contexts — `.blocks-specimen__head` and
  `.blocks-specimen-swatch__facts-line` are `<p>` elements with no `display`
  declaration (specimen.css). With one half at `display: none`, a
  whitespace-only text node between them WOULD collapse to a rendered space:
  "light theme , on --blocks-bg-raised." So normalise() must never be changed
  to delete whitespace between tags.

  NOTHING HERE INVENTS A VALUE. Every number is read from the token source and
  every colour on screen is painted with `var(--token)` — never with the value
  this file parsed. That is the specimen principle, and it is also what makes
  a parser bug visible instead of plausible: the printed hex would disagree
  with the rectangle beside it.
*/

import { type Colour, formatRatio, gradeOf, measure, readColour, type Use } from "./colour.ts";
import { mergeStrings, type SpecimenStrings } from "./strings.ts";
import { THEMES, type Theme, type Token, type TokenSource } from "./token-source.ts";

/* --------------------------------------------------------------------------
   THE SPECS

   These are the API, in both formats. Every field maps to one prop on the
   component and one `data-` attribute in the markup, so a block can be read
   back into the spec that produced it.
   -------------------------------------------------------------------------- */

interface Common {
  /** A sentence introducing the specimen. Rendered above it. Author text. */
  caption?: string;
  /**
   * Extra classes from the call site.
   *
   * Part of the round trip: the drift guard reads them back off the pasted
   * block's `class` attribute (minus the two names rootClass writes itself)
   * and hands them to this emitter again, so a hand-edited class is drift
   * like any other.
   */
  className?: string;
  /**
   * Which themes to state facts for.
   *
   * Two themes (the default) puts both in the document and lets CSS show one
   * — see specimen.css. One theme states that theme's facts unconditionally,
   * with no CSS dependency at all, which is the escape hatch for a docs page
   * that pins a theme or that wants the two side by side.
   */
  themes?: readonly Theme[];
}

export interface ColourSpec extends Common {
  kind: "colour";
  /** A token name prefix. New tokens in the group appear with nothing edited. */
  group?: string;
  /** An explicit ordered list instead, without the namespace prefix. */
  tokens?: string[];
  /** The token whose colour the swatches sit on and are measured against. */
  on: string;
  /** What the ramp is for, which is what decides the grade. */
  use: Use;
}

export interface TypeSpec extends Common {
  kind: "type";
  group: string;
  /**
   * A typeface token, without the namespace prefix.
   *
   * Required with a default rather than inferred, because it cannot be
   * inferred. tokens.css keeps size, line height, and face as three
   * independent families and encodes no pairing between them, so the specimen
   * either asks or invents one. Drawing `--blocks-fs-hero` in the text face
   * when the site sets it in the display face would be the specimen
   * describing a system nobody built.
   */
  face: string;
  /** A line-height token, without the namespace prefix. */
  lineHeight: string;
  /** The words each step is drawn in. */
  sample: string;
}

export interface SpaceSpec extends Common {
  kind: "space";
  group: string;
}

export type Spec = ColourSpec | TypeSpec | SpaceSpec;

/** What every render needs besides the spec: where the values come from. */
export interface RenderContext {
  source: TokenSource;
  strings?: Partial<SpecimenStrings>;
  /** Root font size used for the pixel translations in labels. */
  rootPx?: number;
  /**
   * The token specimen.css paints its own labels with, used only to decide
   * whether a colour card may take the plane it measures against as its
   * background. Defaults to `ink`, which is the kit's name for it. A source
   * that has no such token simply never gets the painted card — the swatch
   * still carries the plane as a surround, so no measurement changes.
   */
  labelToken?: string;
}

export const DEFAULTS = {
  colour: { on: "bg-raised", use: "text" as Use },
  type: {
    group: "fs",
    face: "font-text",
    lineHeight: "lh-normal",
    sample: "Every letter at its own step",
  },
  space: { group: "space" },
  rootPx: 16,
} as const;

/* --------------------------------------------------------------------------
   ESCAPING AND ASSEMBLY
   -------------------------------------------------------------------------- */

/**
 * A blank line in author text, which would end the HTML block.
 *
 * `\r\n` counted as well as `\n`: a caption can arrive from a frontmatter
 * string in a file with Windows line endings, and CommonMark ends the block
 * on either.
 */
const BLANK_LINE = /\r?\n[^\S\r\n]*\r?\n/;

/**
 * Author text with a blank line in it, refused rather than reflowed.
 *
 * The header's rule — nothing here may emit a blank line — is the emitter's
 * to keep, and every string this file writes is its own EXCEPT the caption
 * and the type sample. A blank line in either produces one in the output,
 * inside a `data-` attribute and in the rendered paragraph, and CommonMark
 * then parses the rest of the specimen as Markdown: half a block wrapped in
 * stray paragraphs, on a page whose whole claim is that its markup is
 * machine-written.
 *
 * Collapsing it silently was the other option and is the worse one. A guard
 * that edits an author's sentence teaches nobody, and this package refuses
 * rather than repairs everywhere else (conventions §8: name the file, print
 * the fix).
 */
export function assertNoBlankLine(value: string, field: string, where: string): void {
  if (!BLANK_LINE.test(value)) return;

  throw new Error(
    [
      `${where} was given a ${field} containing a blank line.`,
      "A specimen is one HTML block in a Markdown document, and CommonMark ends an HTML block at the first blank line —",
      "everything after it would be parsed as Markdown again, wrapping half the specimen in stray paragraphs.",
      `Write the ${field} as one paragraph.`,
    ].join(" "),
  );
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttribute(value: string): string {
  return escapeText(value).replace(/"/g, "&quot;");
}

/**
 * A custom property name, checked before it is written into a `style`
 * attribute.
 *
 * DECISIONS entry 14 established the rule for the media components: every
 * style-bound value is parsed and re-emitted rather than passed through,
 * because an inline custom property is a real injection point. The names here
 * come from a parsed CSS file rather than from a form field, but the file is
 * still input, and `--x: red; background-image: url(…)` is a two-character
 * escape away from being a token name.
 */
function assertPropertyName(name: string, where: string): string {
  if (!/^--[A-Za-z0-9_-]+$/.test(name)) {
    throw new Error(
      [
        `${where} would paint with \`${name}\`, which is not a plain custom property name.`,
        "A specimen writes token names into a style attribute, so it accepts only --name characters: letters, digits, underscores, hyphens.",
        "Rename the token, or exclude it from the group.",
      ].join(" "),
    );
  }
  return name;
}

/** `name="value"` for every entry that has one, in the order given. */
function attributes(pairs: [string, string | undefined][]): string {
  return pairs
    .filter((pair): pair is [string, string] => pair[1] !== undefined)
    .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
    .join("");
}

/** Joins lines with newlines, dropping the empty ones a blank line would make. */
function lines(...parts: (string | false | undefined)[]): string {
  return parts.filter((part): part is string => typeof part === "string" && part !== "").join("\n");
}

function code(text: string): string {
  return `<code>${escapeText(text)}</code>`;
}

function rootClass(kind: string, extra: string | undefined): string {
  const names = ["blocks-specimen", `blocks-specimen--${kind}`, extra].filter(Boolean) as string[];
  return names.map((name) => escapeAttribute(name)).join(" ");
}

/**
 * The token file's name as the note prints it.
 *
 * A path goes in `<code>`, because that is what it is. The default label
 * ("the token file") is a phrase rather than a path, and a phrase set in the
 * mono face reads as a filename that does not exist.
 */
function fileLabel(file: string): string {
  return /\s/.test(file) ? escapeText(file) : code(file);
}

/* --------------------------------------------------------------------------
   SHARED PIECES
   -------------------------------------------------------------------------- */

/**
 * The halves of a fact that differs by theme.
 *
 * BOTH ARE IN THE DOCUMENT AND CSS SHOWS ONE, which is the only way a static
 * page can state a resolved value and still be correct after the reader's
 * theme changes. `display: none` takes the inactive half out of the
 * accessibility tree and out of find-in-page as well, so a screen reader
 * hears one value rather than two.
 *
 * The mechanism is CSS-dependent and that is a real caveat, documented in
 * specimen.css and in the component doc: with stylesheets off, both values
 * are announced back to back. `themes={["dark"]}` renders one theme
 * unconditionally and has no such dependency — which is why a single theme
 * emits NO theme-note attribute at all rather than a hidden second half.
 */
function perTheme(
  themes: readonly Theme[],
  className: string,
  part: string,
  render: (theme: Theme) => string,
): string {
  if (themes.length === 1) {
    const only = themes[0] as Theme;
    return `<span class="${className}" data-blocks-part="${part}">${render(only)}</span>`;
  }

  return themes
    .map(
      (theme) =>
        `<span class="${className}" data-blocks-part="${part}" data-blocks-theme-note="${theme}">${render(theme)}</span>`,
    )
    .join("");
}

function caption(spec: Common, why: string): string | false {
  if (spec.caption === undefined) return false;
  assertNoBlankLine(spec.caption, "caption", why);

  return `  <p class="blocks-specimen__caption" data-blocks-part="specimen-caption">${escapeText(spec.caption)}</p>`;
}

/** The tokens a spec asks for, in one theme. */
function collect(
  source: TokenSource,
  theme: Theme,
  group: string | undefined,
  names: string[] | undefined,
  why: string,
): Token[] {
  if (names) return names.map((name) => source.require(theme, name, why));
  if (group) return [...source.group(theme, group, why)];

  throw new Error(
    `${why} was given neither a group nor a list of tokens. A specimen needs to know which tokens it is showing.`,
  );
}

/**
 * The same token list, checked to be the same in every theme.
 *
 * A group could in principle resolve differently per theme, and a ramp whose
 * rows changed identity between light and dark would print one token's name
 * against another token's value the moment the theme changed. Nothing in the
 * kit's tokens.css does this, and this is what stops it arriving unnoticed.
 */
function alignedNames(
  themes: readonly Theme[],
  byTheme: Record<Theme, Token[]>,
  why: string,
  file: string,
): string[] {
  const [first, ...rest] = themes as Theme[];
  const names = (byTheme[first as Theme] ?? []).map((token) => token.name);

  for (const theme of rest) {
    const other = (byTheme[theme] ?? []).map((token) => token.name);
    if (other.join(" ") === names.join(" ")) continue;

    throw new Error(
      [
        `${why} resolves to different tokens in different themes:`,
        `${first} has ${names.join(", ")} and ${theme} has ${other.join(", ")}.`,
        "A specimen row carries one name and one value per theme, so the two lists have to be the same list.",
        `Declare the missing token for both themes in ${file}.`,
      ].join(" "),
    );
  }

  return names;
}

function themesOf(spec: Common, why: string): readonly Theme[] {
  const themes = spec.themes ?? THEMES;

  if (themes.length === 0) {
    throw new Error(
      `${why} was given an empty themes list, which would render a specimen that states no values at all.`,
    );
  }

  const seen = new Set(themes);
  if (seen.size !== themes.length) {
    throw new Error(
      `${why} lists a theme twice, which would print every fact twice and show both at once.`,
    );
  }

  return themes;
}

function stringsOf(context: RenderContext): SpecimenStrings {
  return mergeStrings(context.strings);
}

/* --------------------------------------------------------------------------
   COLOUR
   -------------------------------------------------------------------------- */

function renderColour(spec: ColourSpec, context: RenderContext): string {
  const { source } = context;
  const strings = stringsOf(context);
  const why = `<ColourRamp ${spec.group ? `group="${spec.group}"` : `tokens="${(spec.tokens ?? []).join(" ")}"`} />`;
  const themes = themesOf(spec, why);
  const planeName = assertPropertyName(source.qualify(spec.on), why);

  const byTheme = {} as Record<Theme, Token[]>;
  const planes = {} as Record<Theme, Colour>;
  const inkOnPlane = {} as Record<Theme, number>;

  for (const theme of themes) {
    byTheme[theme] = collect(source, theme, spec.group, spec.tokens, why);
    planes[theme] = readColour(
      source.require(theme, planeName, why).value,
      `${why} plane ${planeName}`,
    );

    /*
      THE CARD IS PAINTED WITH THE PLANE, BUT ONLY WHEN IT CAN BE.

      A ratio describing a surface the swatch is not sitting on is a claim
      rather than a measurement, so the default arrangement puts the whole
      card on the plane and lets the reader see the two colours meeting. That
      works for the surfaces, which is what a ramp is nearly always measured
      against.

      It stops working the moment the plane is a fill rather than a surface.
      `on="accent"` is the case that matters, because every design system has
      an "on" colour and --blocks-accent-on is meaningless measured against
      anything else: painting the card in the accent would leave the
      specimen's own labels at about 2:1, so a component about contrast would
      be failing it.

      Refusing that was the first answer in the source system and it was the
      wrong one — it made the one pairing the palette actually defines
      impossible to show. So the swatch carries the plane as a surround
      instead, and only the card's background is conditional. Measured rather
      than assumed, in every theme, because a plane can clear 4.5:1 in one and
      not the other.
    */
    const label = source.find(theme, context.labelToken ?? "ink");
    inkOnPlane[theme] = label
      ? measure(readColour(label.value, `${why} label colour`), planes[theme]).ratio
      : 0;
  }

  const planeCarriesLabels = themes.every((theme) => (inkOnPlane[theme] ?? 0) >= 4.5);
  /* Names are checked BEFORE any value is read, so the refusal an author gets
     for a name that cannot be written into a style attribute is about the
     name rather than about whatever its value happened to parse as. */
  const names = alignedNames(themes, byTheme, why, source.file).map((name) =>
    assertPropertyName(name, why),
  );

  const measured = names.map((name) => {
    const facts = {} as Record<Theme, { colour: Colour; ratio: number; ambiguous: boolean }>;

    for (const theme of themes) {
      const token = (byTheme[theme] ?? []).find((entry) => entry.name === name) as Token;
      const colour = readColour(token.value, `${why} token ${name}`);
      const result = measure(colour, planes[theme] as Colour);
      facts[theme] = { colour, ratio: result.ratio, ambiguous: result.ambiguous };
    }

    return { name, facts };
  });

  const ambiguous = measured.some((row) => themes.some((theme) => row.facts[theme]?.ambiguous));

  const rows = measured.map((row) => {
    const facts = perTheme(
      themes,
      "blocks-specimen-swatch__facts",
      "specimen-swatch-facts",
      (theme) => {
        const fact = row.facts[theme] as { colour: Colour; ratio: number; ambiguous: boolean };
        return strings.colourFacts({
          value: code(fact.colour.display),
          ratio: `<span class="blocks-specimen-swatch__ratio blocks-tabular" data-blocks-part="specimen-ratio">${escapeText(formatRatio(fact.ratio))}</span>`,
          grade: escapeText(strings.grade[gradeOf(fact.ratio, spec.use)]),
          ambiguous: fact.ambiguous,
        });
      },
    );

    return lines(
      '    <li class="blocks-specimen__row blocks-specimen-swatch" data-blocks-part="specimen-row">',
      /*
        Two nested rectangles, both filled with `var()` and never with the
        value this file parsed. The parser could be wrong and these would
        still be the colours the site paints, which is what makes a wrong
        number visible rather than plausible.

        The outer one is the plane and the inner one is the token, so the pair
        the ratio describes is physically what the reader is looking at. When
        the plane is also the card's background, which is the usual case, the
        surround is invisible and the row looks like a single chip.

        aria-hidden on the tile: it is two empty spans, which most assistive
        technology passes over in silence already, and the row states the
        colour as text either way. Saying so explicitly costs nothing and
        removes the reliance on empty-element behaviour the audit flagged.
      */
      `      <p class="blocks-specimen-swatch__id" data-blocks-part="specimen-swatch-id"><span class="blocks-specimen-swatch__tile" data-blocks-part="specimen-swatch-tile" aria-hidden="true" style="background-color: var(${planeName})"><span class="blocks-specimen-swatch__fill" data-blocks-part="specimen-swatch-fill" style="background-color: var(${row.name})"></span></span>${code(row.name)}</p>`,
      `      <p class="blocks-specimen-swatch__facts-line" data-blocks-part="specimen-swatch-facts-line">${facts}</p>`,
      "    </li>",
    );
  });

  const head = strings.colourHead({
    theme: perTheme(themes, "blocks-specimen__theme", "specimen-theme", (theme) =>
      escapeText(strings.themeWord(theme)),
    ),
    plane: code(planeName),
    count: names.length,
  });

  const note = strings.colourNote({
    file: fileLabel(source.file),
    plane: code(planeName),
    ambiguous,
  });

  return lines(
    `<div class="${rootClass("colour", spec.className)}"${attributes([
      ["data-blocks-part", "specimen"],
      ["data-specimen", "colour"],
      ["data-group", spec.group],
      ["data-tokens", spec.tokens?.join(" ")],
      ["data-on", spec.on],
      ["data-use", spec.use],
      ["data-themes", spec.themes ? spec.themes.join(" ") : undefined],
      ["data-caption", spec.caption],
    ])}${planeCarriesLabels ? ` style="background-color: var(${planeName})"` : ""}>`,
    caption(spec, why),
    `  <p class="blocks-specimen__head" data-blocks-part="specimen-head">${head}</p>`,
    '  <ul class="blocks-specimen__rows" role="list" data-blocks-part="specimen-rows">',
    ...rows,
    "  </ul>",
    `  <p class="blocks-specimen__note" data-blocks-part="specimen-note">${note}</p>`,
    "</div>",
  );
}

/* --------------------------------------------------------------------------
   TYPE

   A step is rendered at its real size in the real face, which means the row's
   own font-size is `var(--blocks-fs-step)` and nothing here converts anything
   for the drawing. The pixel figures are for the label only.
   -------------------------------------------------------------------------- */

/** `1.0625rem` becomes `17px`. Anything else is left alone and said plainly. */
export function remToPx(value: string, rootPx: number): string | undefined {
  const px = remToPxNumber(value, rootPx);
  if (px === undefined) return undefined;

  /* Trailing zeroes read as false precision: 15px, not 15.00px. */
  return `${Number(px.toFixed(3))}px`;
}

/** The same translation as a number, or undefined when the value is not a length. */
export function remToPxNumber(value: string, rootPx: number): number | undefined {
  const text = value.trim();

  /* A unitless zero is a length in CSS and the spacing scale starts with one. */
  if (/^[+-]?0(?:\.0+)?$/.test(text)) return 0;

  const rem = /^(-?[\d.]+)rem$/.exec(text);
  if (rem) {
    const px = Number(rem[1]) * rootPx;
    return Number.isFinite(px) ? px : undefined;
  }

  const px = /^(-?[\d.]+)px$/.exec(text);
  if (px) {
    const value = Number(px[1]);
    return Number.isFinite(value) ? value : undefined;
  }

  return undefined;
}

/**
 * The first and last arguments of a `clamp()`, which are its two ends.
 *
 * Depth-counted, so a `clamp(1.375rem, calc(1rem + 2vw), 1.75rem)` splits
 * into three arguments rather than four.
 */
export function clampEnds(value: string): [string, string] | undefined {
  const match = /^clamp\(([\s\S]*)\)$/.exec(value.trim());
  if (!match) return undefined;
  const inside = match[1] as string;

  const parts: string[] = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < inside.length; i += 1) {
    const char = inside[i];
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) {
      parts.push(inside.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(inside.slice(start));

  if (parts.length !== 3) return undefined;
  return [(parts[0] as string).trim(), (parts[2] as string).trim()];
}

/**
 * What a size token resolves to, said in a way that is true.
 *
 * A fluid step has no single computed size, so it is not given one. Printing
 * the midpoint, or the size at some assumed viewport, would be the specimen
 * inventing a number, which is the failure the whole package exists to avoid.
 */
function describeSize(value: string, rootPx: number, strings: SpecimenStrings): string {
  const fixed = remToPx(value, rootPx);
  if (fixed) return strings.typeSizeFixed({ value: escapeText(value), px: escapeText(fixed) });

  const ends = clampEnds(value);
  if (ends) {
    return strings.typeSizeFluid({
      from: escapeText(ends[0]),
      to: escapeText(ends[1]),
      fromPx: escapeText(remToPx(ends[0], rootPx) ?? ends[0]),
      toPx: escapeText(remToPx(ends[1], rootPx) ?? ends[1]),
    });
  }

  return escapeText(value);
}

function renderType(spec: TypeSpec, context: RenderContext): string {
  const { source } = context;
  const strings = stringsOf(context);
  const rootPx = context.rootPx ?? DEFAULTS.rootPx;
  const why = `<TypeScale group="${spec.group}" />`;
  const themes = themesOf(spec, why);
  /* The other author string this file writes verbatim, and it is written into
     `data-sample` as well as into every row. */
  assertNoBlankLine(spec.sample, "sample", why);
  const lineHeightName = assertPropertyName(source.qualify(spec.lineHeight), why);
  const faceName = assertPropertyName(source.qualify(spec.face), why);

  const byTheme = {} as Record<Theme, Token[]>;
  for (const theme of themes) byTheme[theme] = collect(source, theme, spec.group, undefined, why);

  const names = alignedNames(themes, byTheme, why, source.file);

  /*
    The type scale is theme-independent in this system, and that is checked
    rather than assumed: a step that differed between themes would render one
    size and label another as soon as the theme changed. The check runs even
    when a single theme is being shown, because the label would still be
    describing a token whose other half disagrees.
  */
  const [firstTheme, ...otherThemes] = themes as Theme[];
  const sizes = new Map(
    (byTheme[firstTheme as Theme] ?? []).map((token) => [token.name, token.value]),
  );

  for (const theme of otherThemes) {
    for (const token of byTheme[theme] ?? []) {
      if (sizes.get(token.name) === token.value) continue;

      throw new Error(
        [
          `${why} finds ${token.name} declared as ${sizes.get(token.name)} in the ${firstTheme} theme and ${token.value} in the ${theme} theme.`,
          "A type specimen prints one size per step, so a step that changes with the theme needs a theme-aware specimen rather than this one.",
        ].join(" "),
      );
    }
  }

  const lineHeight = source.require(firstTheme as Theme, lineHeightName, why);
  for (const theme of otherThemes) {
    const other = source.require(theme, lineHeightName, why);
    if (other.value === lineHeight.value) continue;

    throw new Error(
      `${why} finds ${lineHeightName} declared as ${lineHeight.value} in the ${firstTheme} theme and ${other.value} in the ${theme} theme, so one label cannot describe both.`,
    );
  }

  /* The face has to exist in every theme too, and its value is never printed:
     a resolved font stack is a paragraph of fallbacks, and the row is drawn
     in it, which says more than the string would. */
  for (const theme of themes) source.require(theme, faceName, why);

  const rows = names.map((name) => {
    const value = sizes.get(name) as string;
    const property = assertPropertyName(name, why);

    return lines(
      '    <li class="blocks-specimen__row blocks-specimen-step" data-blocks-part="specimen-row">',
      /* The sample is set with the token, so this line IS the specimen.
         Nothing computed above reaches it. */
      `      <p class="blocks-specimen-step__sample" data-blocks-part="specimen-sample" style="font-family: var(${faceName}); font-size: var(${property}); line-height: var(${lineHeightName})">${escapeText(spec.sample)}</p>`,
      `      <p class="blocks-specimen-step__facts" data-blocks-part="specimen-step-facts">${strings.typeFacts(
        {
          name: code(property),
          size: `<span class="blocks-tabular">${describeSize(value, rootPx, strings)}</span>`,
          lineHeightName: code(lineHeightName),
          lineHeight: `<span class="blocks-tabular">${escapeText(lineHeight.value)}</span>`,
        },
      )}</p>`,
      "    </li>",
    );
  });

  return lines(
    `<div class="${rootClass("type", spec.className)}"${attributes([
      ["data-blocks-part", "specimen"],
      ["data-specimen", "type"],
      ["data-group", spec.group],
      ["data-face", spec.face],
      ["data-line-height", spec.lineHeight],
      ["data-sample", spec.sample],
      ["data-themes", spec.themes ? spec.themes.join(" ") : undefined],
      ["data-caption", spec.caption],
    ])}>`,
    caption(spec, why),
    `  <p class="blocks-specimen__head" data-blocks-part="specimen-head">${strings.typeHead({ face: code(faceName), count: names.length })}</p>`,
    '  <ul class="blocks-specimen__rows" role="list" data-blocks-part="specimen-rows">',
    ...rows,
    "  </ul>",
    `  <p class="blocks-specimen__note" data-blocks-part="specimen-note">${strings.typeNote({ file: fileLabel(source.file), rootPx })}</p>`,
    "</div>",
  );
}

/* --------------------------------------------------------------------------
   SPACE
   -------------------------------------------------------------------------- */

/**
 * The largest whole number of pixels every step is a multiple of, or
 * undefined when there is no such number.
 *
 * THE AUDIT'S ONE BUG-RISK, FIXED. The source printed "every step is a whole
 * number of the 4px grid" as a hardcoded sentence — "the one hand-written
 * claim in a system whose whole premise is that claims are derived". It is
 * derived here: the greatest common divisor of the steps, in pixels, and only
 * when it can be stated honestly.
 *
 * Four ways it declines to answer, each of which would otherwise produce a
 * true-sounding sentence:
 *
 *   - a step this file cannot read as a length (a clamp, a calc, an em)
 *   - fewer than two non-zero steps, where "a grid" is one number restated
 *   - a divisor below 1px, which is arithmetic rather than a grid
 *   - any step that is not a whole number of pixels
 */
export function gridStep(values: readonly string[], rootPx: number): number | undefined {
  const pixels: number[] = [];

  for (const value of values) {
    const px = remToPxNumber(value, rootPx);
    if (px === undefined) return undefined;
    if (!Number.isInteger(px)) return undefined;
    if (px !== 0) pixels.push(Math.abs(px));
  }

  if (pixels.length < 2) return undefined;

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const step = pixels.reduce((a, b) => gcd(a, b));

  return step >= 1 ? step : undefined;
}

function renderSpace(spec: SpaceSpec, context: RenderContext): string {
  const { source } = context;
  const strings = stringsOf(context);
  const rootPx = context.rootPx ?? DEFAULTS.rootPx;
  const why = `<SpacingScale group="${spec.group}" />`;
  const themes = themesOf(spec, why);

  const byTheme = {} as Record<Theme, Token[]>;
  for (const theme of themes) byTheme[theme] = collect(source, theme, spec.group, undefined, why);

  const names = alignedNames(themes, byTheme, why, source.file);
  const [firstTheme] = themes as Theme[];
  const values = new Map(
    (byTheme[firstTheme as Theme] ?? []).map((token) => [token.name, token.value]),
  );

  /* A spacing token that changed with the theme would print one number and
     draw another width, exactly like the type case above. */
  for (const theme of themes.slice(1)) {
    for (const token of byTheme[theme] ?? []) {
      if (values.get(token.name) === token.value) continue;
      throw new Error(
        [
          `${why} finds ${token.name} declared as ${values.get(token.name)} in the ${firstTheme} theme and ${token.value} in the ${theme} theme.`,
          "A spacing specimen draws one bar per step, so a step that changes with the theme cannot be drawn once.",
        ].join(" "),
      );
    }
  }

  const rows = names.map((name) => {
    const value = values.get(name) as string;
    /* "0, 0px" is one fact said twice, so a zero step prints its declared
       value alone. Every other step gets the pixel translation. */
    const pixels = remToPxNumber(value, rootPx);
    const px = pixels === 0 ? undefined : remToPx(value, rootPx);
    const size = px ? `${escapeText(value)}, ${escapeText(px)}` : escapeText(value);
    const property = assertPropertyName(name, why);

    return lines(
      '    <li class="blocks-specimen__row blocks-specimen-bar" data-blocks-part="specimen-row">',
      `      <p class="blocks-specimen-bar__id" data-blocks-part="specimen-bar-id">${strings.spaceFacts(
        {
          name: code(property),
          value: `<span class="blocks-tabular">${size}</span>`,
        },
      )}</p>`,
      /* The bar IS the token. A zero step draws no bar at all, which is
         correct and is why the track carries a rule at its start: the row
         still shows where the measurement begins, and the printed 0 is what
         says the rest. */
      `      <div class="blocks-specimen-bar__track" data-blocks-part="specimen-bar-track" aria-hidden="true"><span class="blocks-specimen-bar__fill" data-blocks-part="specimen-bar-fill" style="inline-size: var(${property})"></span></div>`,
      "    </li>",
    );
  });

  const grid = gridStep(
    names.map((name) => values.get(name) as string),
    rootPx,
  );

  return lines(
    `<div class="${rootClass("space", spec.className)}"${attributes([
      ["data-blocks-part", "specimen"],
      ["data-specimen", "space"],
      ["data-group", spec.group],
      ["data-themes", spec.themes ? spec.themes.join(" ") : undefined],
      ["data-caption", spec.caption],
    ])}>`,
    caption(spec, why),
    `  <p class="blocks-specimen__head" data-blocks-part="specimen-head">${strings.spaceHead({ count: names.length })}</p>`,
    '  <ul class="blocks-specimen__rows" role="list" data-blocks-part="specimen-rows">',
    ...rows,
    "  </ul>",
    `  <p class="blocks-specimen__note" data-blocks-part="specimen-note">${strings.spaceNote({ file: fileLabel(source.file), rootPx, grid })}</p>`,
    "</div>",
  );
}

/* --------------------------------------------------------------------------
   THE ENTRY POINT
   -------------------------------------------------------------------------- */

export function renderSpecimen(spec: Spec, context: RenderContext): string {
  if (spec.kind === "colour") return renderColour(spec, context);
  if (spec.kind === "type") return renderType(spec, context);
  return renderSpace(spec, context);
}
