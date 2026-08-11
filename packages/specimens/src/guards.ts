/*
  @blocks-md/specimens — build guards.

  Conventions §8: accessibility and correctness invariants are build ERRORS
  with corrective messages, never lint warnings, and the message names the
  file and prints the fix. Two kinds live here.

  1. PROP GUARDS, called from the components' frontmatter. They refuse the
     shapes that render a box which looks finished and says nothing: a ramp
     with no tokens, a type scale with a blank sample, a caption that is only
     whitespace.

  2. THE DRIFT GUARD, `assertSpecimenMarkup`. This is the architecture the
     audit called the exportable idea, generalised off the source system's
     content-collection specifics: a plain-markdown pipeline has no
     components, so an author pastes the emitted block into their document —
     and a pasted block is a snapshot, which is exactly the thing this package
     exists to make impossible. So the guard reads the `data-` attributes off
     the pasted block, calls the SAME emitter the component calls, and refuses
     the build if the two disagree. There is no second implementation to
     drift, and a stale block fails with the current block in the message,
     ready to paste.

  Nothing here knows a content layout. Every guard takes a display path —
  whatever an author would open — the way footnote-preview's guard does
  (DECISIONS entry 7), because the kit cannot know a consumer's file tree.
*/

import {
  assertNoBlankLine,
  type ColourSpec,
  type RenderContext,
  renderSpecimen,
  type SpaceSpec,
  type Spec,
  type TypeSpec,
} from "./render.ts";
import { THEMES, type Theme } from "./token-source.ts";

/* --------------------------------------------------------------------------
   PROP GUARDS
   -------------------------------------------------------------------------- */

function fail(message: string[]): never {
  throw new Error(message.join(" "));
}

/**
 * A caption that is present but blank renders an empty paragraph — and one
 * with a blank line in it ends the HTML block, which is the emitter's own
 * invariant (render.ts) checked here as well so the author is told at the
 * prop they set rather than from inside the emitter.
 */
export function assertCaption(caption: string | undefined, component: string): void {
  if (caption === undefined) return;

  if (caption.trim() === "") {
    fail([
      `${component} was given a blank caption, which renders an empty paragraph above the specimen.`,
      "Write the sentence, or omit the prop.",
    ]);
  }

  assertNoBlankLine(caption, "caption", component);
}

export function assertColourRamp(options: {
  group?: string | undefined;
  tokens?: readonly string[] | undefined;
  caption?: string | undefined;
}): void {
  const { group, tokens, caption } = options;

  if (group === undefined && tokens === undefined) {
    fail([
      "<ColourRamp> needs either a group or a list of tokens.",
      'group="ink" is the usual one, and it is the form that picks up a token added to the token file later.',
    ]);
  }

  if (group !== undefined && tokens !== undefined) {
    fail([
      "<ColourRamp> was given both a group and a list of tokens, and the two answer the same question differently.",
      "Keep the group, which stays in step with the token file on its own, unless the set is not a prefix.",
    ]);
  }

  if (tokens !== undefined && tokens.length === 0) {
    fail([
      "<ColourRamp tokens={[]} /> has nothing to show.",
      "An empty ramp renders an empty box, which is the one thing a specimen must not do: it looks finished.",
    ]);
  }

  if (group !== undefined && group.trim() === "") {
    fail([
      '<ColourRamp group="" /> names no group.',
      'A group is a prefix on a custom property name, without the namespace: "ink", "bg", "space".',
    ]);
  }

  if (tokens?.some((name) => name.trim() === "")) {
    fail([
      "<ColourRamp> was given a blank token name in its list.",
      "Every entry is a custom property name without the namespace prefix, and a blank one would render a row with no colour and no name.",
    ]);
  }

  assertCaption(caption, "<ColourRamp>");
}

export function assertTypeScale(options: {
  sample?: string | undefined;
  caption?: string | undefined;
}): void {
  if (options.sample !== undefined) {
    if (options.sample.trim() === "") {
      fail([
        '<TypeScale sample="" /> draws every step as an empty line.',
        "The sample IS the specimen, so it cannot be blank.",
      ]);
    }

    assertNoBlankLine(options.sample, "sample", "<TypeScale>");
  }

  assertCaption(options.caption, "<TypeScale>");
}

export function assertSpacingScale(options: { caption?: string | undefined }): void {
  assertCaption(options.caption, "<SpacingScale>");
}

/**
 * A `themes` list, checked before it reaches the emitter.
 *
 * Strings rather than a union at the authoring boundary, because a `.md`
 * block carries `data-themes="light dark"` and an Astro prop may come from a
 * content collection, where the type is whatever the frontmatter said.
 */
export function assertThemes(
  value: readonly string[] | undefined,
  component: string,
): Theme[] | undefined {
  if (value === undefined) return undefined;

  const themes: Theme[] = [];

  for (const entry of value) {
    const name = entry.trim();
    if (name !== "light" && name !== "dark") {
      fail([
        `${component} was given themes="${value.join(" ")}", and "${entry}" is not a theme this package knows.`,
        `The themes are ${THEMES.join(" and ")}, in the order they should be read.`,
      ]);
    }
    if (themes.includes(name)) {
      fail([
        `${component} lists "${name}" twice, which would print every fact twice and show both at once.`,
      ]);
    }
    themes.push(name);
  }

  if (themes.length === 0) {
    fail([
      `${component} was given an empty themes list, which would render a specimen that states no values at all.`,
      "Omit the prop for both themes, or name the one you want.",
    ]);
  }

  return themes;
}

/* --------------------------------------------------------------------------
   THE DRIFT GUARD
   -------------------------------------------------------------------------- */

/**
 * Whitespace-normalised comparison.
 *
 * Runs of whitespace collapse to one space rather than disappearing, so a
 * reindented paste still matches and a paste that lost the space in the
 * middle of a sentence does not. What survives is the PRESENCE or absence of
 * whitespace between two tags, and that has to keep surviving: two of the
 * places this emitter writes adjacent elements are the per-theme span pairs,
 * which sit in plain inline formatting contexts, where an inserted
 * whitespace-only node paints a space beside a hidden half ("light theme ,
 * on …"). Never change this to delete whitespace between tags — the render.ts
 * header carries the full argument.
 */
function normalise(html: string): string {
  return html.replace(/\s+/g, " ").trim();
}

function decode(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Attributes of one opening tag, decoded. Machine-generated markup only. */
function readAttributes(tag: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of tag.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) {
    found.set(match[1] as string, decode(match[2] as string));
  }
  return found;
}

interface FoundBlock {
  html: string;
  index: number;
}

/**
 * Fenced and inline code, blanked, so a document that ILLUSTRATES specimen
 * markup is not read as a stale paste.
 *
 * Every markdown-reading guard in this kit does this first — callout,
 * footnote-preview, tabs, figure, prose, outcome, pull-quote, meta-list,
 * link-list, product-card, product-shelf, subscribe, call-to-action,
 * annotated-image — and this one owes it more than most: the package's own
 * doc page quotes an elided specimen block in its Anatomy fence, which the
 * guard read as a block that had drifted and offered to "fix" by pasting a
 * whole real specimen over the example.
 *
 * SPACES, NOT DELETION, and that is the one difference from the sibling
 * implementations. findBlocks slices real blocks out of the same string by
 * character offset and reports a line number from it, so the blanked copy has
 * to be the same length and keep every newline. Line by line rather than one
 * regex, because a regex for nested and unbalanced fences is unreadable and
 * this has to be obviously correct. Indented code blocks are not stripped,
 * for the reason callout/guards.ts gives: telling one from an over-indented
 * real block means tracking list context.
 */
function blankCode(source: string): string {
  const blank = (text: string) => " ".repeat(text.length);
  let fence: string | null = null;

  return source
    .split("\n")
    .map((line) => {
      const opener = /^\s*(`{3,}|~{3,})/.exec(line);

      if (fence !== null) {
        if (opener && line.trim().startsWith(fence)) fence = null;
        return blank(line);
      }

      if (opener) {
        /* The group always exists when the regex matches; index access widens
           to `| undefined` under noUncheckedIndexedAccess, so restate it. */
        fence = opener[1] ?? opener[0];
        return blank(line);
      }

      return line.replace(/`[^`\n]*`/g, blank);
    })
    .join("\n");
}

/**
 * Every specimen ROOT in a document, in order.
 *
 * The class has to be `blocks-specimen` exactly, as the first name in the
 * list — which is where the emitter always puts it. A looser
 * `class="blocks-specimen[^"]*"` also matches `blocks-specimen-bar__track`,
 * the inner div of a spacing scale, and every spacing block would then be
 * read as containing a second, malformed specimen.
 *
 * Matching and the depth walk both run over the blanked copy, so a block
 * inside a code fence is not merely skipped at the end — it is never found,
 * and neither are the `<div>`s inside it. Slicing then reads the REAL string
 * at those offsets, which the same-length blanking keeps aligned.
 */
function findBlocks(html: string): FoundBlock[] {
  const blocks: FoundBlock[] = [];
  const scanned = blankCode(html);
  const opening = /<div\b[^>]*\bclass="blocks-specimen(?:\s[^"]*)?"[^>]*>/g;

  for (const match of scanned.matchAll(opening)) {
    const start = match.index;
    let depth = 0;
    let i = start;
    let end = -1;

    while (i < scanned.length) {
      const nextOpen = scanned.indexOf("<div", i);
      const nextClose = scanned.indexOf("</div>", i);
      if (nextClose === -1) break;

      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth += 1;
        i = nextOpen + 4;
        continue;
      }

      depth -= 1;
      if (depth === 0) {
        end = nextClose + "</div>".length;
        break;
      }
      i = nextClose + 6;
    }

    if (end === -1) {
      throw new Error(
        [
          "A specimen block is missing its closing </div>.",
          'The block is emitted as one element; paste all of it, from <div class="blocks-specimen…" to the last </div>.',
        ].join(" "),
      );
    }

    blocks.push({ html: html.slice(start, end), index: start });
  }

  return blocks;
}

/** The line the block starts on, so the message names a place to look. */
function lineOf(html: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < html.length; i += 1) {
    if (html[i] === "\n") line += 1;
  }
  return line;
}

/**
 * The author's own classes: everything on the root but the two names the
 * emitter writes itself.
 *
 * NAMED, NOT PATTERN-MATCHED. Dropping the whole `blocks-specimen--*` family
 * would also drop a consumer's own modifier — and a consumer who follows the
 * kit's BEM spelling (`blocks-specimen--wide`) is doing the expected thing.
 * The re-derived block would then be missing a class, and the guard would
 * report that as the token file having drifted, which is a false accusation
 * with a paste-this-instead message attached.
 *
 * rootClass() writes exactly `blocks-specimen` and `blocks-specimen--<kind>`,
 * once each, before the author's string. Removing one occurrence of each is
 * the exact inverse, and it survives the pathological case where the author's
 * own class IS the kind modifier.
 */
function authorClasses(value: string | undefined, kind: string | undefined): string | undefined {
  const emitted = ["blocks-specimen", `blocks-specimen--${kind ?? ""}`];
  const rest: string[] = [];

  for (const name of (value ?? "").split(/\s+/)) {
    if (name === "") continue;
    const at = emitted.indexOf(name);
    if (at !== -1) {
      emitted.splice(at, 1);
      continue;
    }
    rest.push(name);
  }

  return rest.length > 0 ? rest.join(" ") : undefined;
}

/** The spec a pasted block says it was rendered from. */
function specOf(attributes: Map<string, string>, file: string, line: number): Spec {
  const kind = attributes.get("data-specimen");
  const where = `${file} line ${line}`;

  const common = {
    ...(attributes.has("data-caption")
      ? { caption: attributes.get("data-caption") as string }
      : {}),
    ...(attributes.has("data-themes")
      ? {
          themes: assertThemes(
            (attributes.get("data-themes") as string).split(/\s+/),
            where,
          ) as Theme[],
        }
      : {}),
    ...(() => {
      const className = authorClasses(attributes.get("class"), kind);
      return className !== undefined ? { className } : {};
    })(),
  };

  if (kind === "colour") {
    const tokens = attributes.get("data-tokens");
    const spec: ColourSpec = {
      kind: "colour",
      ...common,
      ...(attributes.has("data-group") ? { group: attributes.get("data-group") as string } : {}),
      ...(tokens !== undefined ? { tokens: tokens.split(/\s+/).filter(Boolean) } : {}),
      on: attributes.get("data-on") ?? "",
      use: (attributes.get("data-use") ?? "text") as ColourSpec["use"],
    };
    return spec;
  }

  if (kind === "type") {
    const spec: TypeSpec = {
      kind: "type",
      ...common,
      group: attributes.get("data-group") ?? "",
      face: attributes.get("data-face") ?? "",
      lineHeight: attributes.get("data-line-height") ?? "",
      sample: attributes.get("data-sample") ?? "",
    };
    return spec;
  }

  if (kind === "space") {
    const spec: SpaceSpec = {
      kind: "space",
      ...common,
      group: attributes.get("data-group") ?? "",
    };
    return spec;
  }

  throw new Error(
    [
      `${where} carries a block with class "blocks-specimen" and ${kind === undefined ? "no data-specimen attribute" : `data-specimen="${kind}"`}, which is not a specimen this package can re-derive.`,
      "The attribute is how the guard knows which specimen to rebuild, so it has to survive the paste intact.",
      "Re-copy the block from the component's output.",
    ].join(" "),
  );
}

/**
 * Refuses a pasted specimen block that no longer matches the token file.
 *
 * @param html The document's rendered HTML, or the raw markdown — the guard
 *   only looks at specimen blocks, and a block is verbatim HTML in both.
 * @param file A display path, so the message names something to open.
 * @param context Where the values come from. The same context the components
 *   render with, or the numbers would be re-derived from a different file.
 */
export function assertSpecimenMarkup(html: string, file: string, context: RenderContext): void {
  for (const block of findBlocks(html)) {
    const line = lineOf(html, block.index);
    const attributes = readAttributes(block.html.slice(0, block.html.indexOf(">") + 1));
    const spec = specOf(attributes, file, line);
    const expected = renderSpecimen(spec, context);

    if (normalise(expected) === normalise(block.html)) continue;

    throw new Error(
      [
        `The specimen block at ${file} line ${line} no longer matches ${context.source.file}.`,
        "A pasted specimen is a snapshot, and the values it printed have changed since it was pasted —",
        "which is the exact failure this package exists to make impossible, so the build stops here.",
        "Replace the block with this one:",
        "",
        expected,
      ].join("\n"),
    );
  }
}
