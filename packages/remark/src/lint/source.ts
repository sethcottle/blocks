/*
  Reading the raw markdown, safely.

  Three of the rules here check things that are not mdast nodes: footnote
  markers that never parsed (an undefined `[^1]` stays literal text — which
  is the failure), and hand-written kit markup, which arrives as one `html`
  node covering thirty lines. Both want the source string.

  MASKING BEATS STRIPPING, and the tree is what makes it exact. The source
  site's guards blanked fenced and inline code with a hand-rolled line
  scanner, because they ran before any parser and a regex for unbalanced
  fences is unreadable. Here the parse has already happened, so the exact
  ranges of every `code` and `inlineCode` node are known: masking those and
  nothing else means a post that DOCUMENTS this syntax — `[^1]`, a
  `<blocks-tabs>` copy block, `![alt](src)` in a fence — is never refused
  for the examples it is explaining, and no heuristic is involved.

  Masked characters become spaces rather than disappearing, so every offset
  after a mask still points at the character it pointed at, which is what
  keeps the reported line and column honest.
*/

import type { Nodes, Root } from "mdast";
import type { Point } from "unist";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { pointAtOffset } from "../message.ts";

/** The document as written. */
export function sourceOf(file: VFile): string {
  return String(file.value ?? "");
}

/** Replaces a range with spaces, keeping every newline where it was. */
function blank(source: string, start: number, end: number): string {
  const masked = source.slice(start, end).replace(/[^\n]/g, " ");
  return source.slice(0, start) + masked + source.slice(end);
}

/**
 * The source with code (fenced, indented, and inline) blanked out.
 *
 * Nothing else is masked. `html` nodes stay, because hand-written kit
 * markup is precisely what two of these rules are looking for.
 */
export function maskCode(tree: Root, file: VFile): string {
  let source = sourceOf(file);

  visit(tree, (node: Nodes) => {
    if (node.type !== "code" && node.type !== "inlineCode") return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    source = blank(source, start, end);
  });

  return source;
}

/** The 1-based line and column an absolute offset falls on. */
export function pointAt(source: string, offset: number): Point {
  return pointAtOffset(source, offset);
}

/** One opening tag found in a source string. */
export interface Tag {
  /** Lower-cased element name. */
  name: string;
  /** Offset of the `<`, absolute in the string it was found in. */
  index: number;
  /** The whole opening tag, `<img …>`. */
  raw: string;
  /** Attribute value, or null when the attribute is absent. */
  attribute(name: string): string | null;
  /** The class attribute split into tokens; empty when there is none. */
  classes: string[];
}

/*
  Attribute values may hold `>` inside quotes, so the tag pattern consumes
  quoted runs whole rather than stopping at the first `>`. Attributes are
  matched in both quotings and unquoted, which is the one place this is more
  forgiving than the registry guards: those match double quotes only, on the
  argument that every documented copy block uses them and a single-quoted
  attribute should be uncounted rather than miscounted. A pipeline sees far
  more hand-rolled markup than a copy-pasted block, so here an attribute
  that exists is read however it was quoted.
*/
const TAG = /<([a-zA-Z][a-zA-Z0-9:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;

function attributeOf(attributes: string, name: string): string | null {
  const pattern = new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i");
  const hit = pattern.exec(attributes);
  if (!hit) {
    /* A bare attribute (`<details open>`) is present with an empty value,
       the same shape HTML gives it. */
    return new RegExp(`(?:^|\\s)${name}(?=\\s|$)`, "i").test(attributes) ? "" : null;
  }
  return hit[2] ?? hit[3] ?? hit[4] ?? "";
}

/** Every opening tag in a source string, in order. */
export function tagsIn(source: string): Tag[] {
  const out: Tag[] = [];

  for (const hit of source.matchAll(TAG)) {
    const attributes = hit[2] ?? "";
    const classAttribute = attributeOf(attributes, "class");

    out.push({
      name: (hit[1] ?? "").toLowerCase(),
      index: hit.index ?? 0,
      raw: hit[0],
      attribute: (name: string) => attributeOf(attributes, name),
      classes: (classAttribute ?? "").split(/\s+/).filter(Boolean),
    });
  }

  return out;
}

/**
 * Cuts a source into one slice per region, each running from an opener to
 * the next opener or the end.
 *
 * Exact for markup that does not nest, which is why nesting is refused
 * separately — and it is what makes "this set has one panel" a question a
 * scanner can answer at all, rather than only "the page has four panels and
 * three sets".
 */
export function regionsOf(source: string, opener: RegExp): { index: number; text: string }[] {
  const starts = Array.from(
    source.matchAll(
      new RegExp(opener.source, opener.flags.includes("g") ? opener.flags : `${opener.flags}g`),
    ),
    (hit) => hit.index ?? 0,
  );

  return starts.map((start, position) => ({
    index: start,
    text: source.slice(start, starts[position + 1] ?? source.length),
  }));
}

/** Counts non-overlapping matches without building the array. */
export function countOf(source: string, pattern: RegExp): number {
  return (source.match(new RegExp(pattern.source, "g")) ?? []).length;
}
