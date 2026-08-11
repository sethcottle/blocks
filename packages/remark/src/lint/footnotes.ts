/*
  The four footnote rules, generalised from the source site's
  footnote-guards.ts.

  WHY THESE ARE SOURCE-SCANNED AND NOT TREE-WALKED, which is the finding
  that shapes the whole file: a footnote CALL is only tokenised when a
  matching definition exists. micromark's GFM footnote extension collects
  the definitions first and only then recognises `[^1]` as a reference, so
  the orphan reference — the single most common mistake — never appears in
  the tree at all. It survives as four literal characters in the middle of a
  sentence, which reads as a typo rather than as a missing note. A rule that
  visited `footnoteReference` nodes would be blind to precisely the fault it
  exists to catch. So the markers are read out of the source, with code
  masked by exact node ranges (see source.ts).

  Every failure here is silent in the output and invisible in a diff:

  - a reference with no definition renders as `[^1]` in the prose;
  - a definition nobody references is dropped from the page entirely, so the
    author's sentence is simply not there and nothing says so;
  - a second definition of one id is dropped — the copy-paste failure of
    writing two notes and publishing one;
  - an id with whitespace in it is not footnote syntax at all, so both
    halves render literally, for a reason an author cannot see by reading
    their own file.

  IDS ARE COMPARED CASE-INSENSITIVELY, and that is measured rather than
  polite: `[^Note]` resolves against `[^note]:` in both remark-gfm and
  Astro's own processor, so a case-sensitive rule would refuse files that
  render perfectly.

  ORDER MATTERS. Whitespace ids are reported by their own rule, and the
  orphan and duplicate rules skip those markers — otherwise one mistyped id
  is reported three times, twice in words that describe a different fault.
*/

import type { Root } from "mdast";
import type { VFile } from "vfile";

import { report } from "../message.ts";
import { blocksRule } from "./rule.ts";
import { maskCode, pointAt } from "./source.ts";

export const FOOTNOTE_IDS = "footnote-ids";
export const FOOTNOTE_DUPLICATES = "footnote-duplicates";
export const FOOTNOTE_ORPHANS = "footnote-orphans";
export const FOOTNOTE_MARKUP = "footnote-markup";

/* Permissive on purpose: an id containing a space is one of the failures
   being caught, and a strict pattern would not match it to report it. */
const ANY_MARKER = /\[\^([^\]\n]+)\]/g;
const DEFINITION_LINE = /^ {0,3}\[\^([^\]\n]+)\]:/;

interface Marker {
  /** Lower-cased, because both pipelines resolve ids case-insensitively. */
  key: string;
  /** As the author typed it, for the message. */
  raw: string;
  /** Absolute offset of the `[`. */
  index: number;
}

interface Markers {
  definitions: Marker[];
  references: Marker[];
}

/**
 * Splits the markers into definitions and references.
 *
 * Definition openers are blanked with a run of the same length before
 * references are scanned, so `[^1]:` at the start of a line is counted once
 * as a definition rather than also as a reference to itself. Same length
 * matters: every offset after it still points at the character it did.
 */
function markersIn(source: string): Markers {
  const definitions: Marker[] = [];
  let offset = 0;

  const scannable = source
    .split("\n")
    .map((line) => {
      const hit = DEFINITION_LINE.exec(line);
      const start = offset;
      offset += line.length + 1;

      if (!hit) return line;

      const raw = hit[1] ?? "";
      definitions.push({
        key: raw.trim().toLowerCase(),
        raw,
        /* The `[`, past whatever indentation the line carried. */
        index: start + hit[0].indexOf("["),
      });

      /* The colon is kept so the blanked run is not mistaken for a list
         marker by anything reading this later; only the bracketed part is
         erased. */
      return `${" ".repeat(hit[0].length - 1)}:${line.slice(hit[0].length)}`;
    })
    .join("\n");

  const references: Marker[] = [];

  for (const hit of scannable.matchAll(ANY_MARKER)) {
    const raw = hit[1] ?? "";
    references.push({ key: raw.trim().toLowerCase(), raw, index: hit.index ?? 0 });
  }

  return { definitions, references };
}

/** A marker whose id could never be footnote syntax. */
function malformed(marker: Marker): boolean {
  return /\s/.test(marker.raw) || marker.raw.trim() === "";
}

export function checkFootnoteIds(tree: Root, file: VFile): void {
  const source = maskCode(tree, file);
  const { definitions, references } = markersIn(source);

  for (const marker of [...references, ...definitions]) {
    if (!malformed(marker)) continue;

    const suggestion = marker.raw.trim().split(/\s+/).filter(Boolean).join("-") || "note";

    report(file, pointAt(source, marker.index), FOOTNOTE_IDS, [
      `\`[^${marker.raw}]\` is not a footnote id.`,
      "A footnote id cannot contain whitespace, and one that does is not recognised as footnote syntax at all: the brackets render into the sentence as literal text.",
      `Use a single word — \`[^${suggestion}]\` — in both the reference and the definition.`,
    ]);
  }
}

export function checkFootnoteDuplicates(tree: Root, file: VFile): void {
  const source = maskCode(tree, file);
  const { definitions } = markersIn(source);
  const seen = new Map<string, number>();

  for (const definition of definitions) {
    if (malformed(definition)) continue;

    const first = seen.get(definition.key);
    if (first === undefined) {
      seen.set(definition.key, pointAt(source, definition.index).line);
      continue;
    }

    report(file, pointAt(source, definition.index), FOOTNOTE_DUPLICATES, [
      `\`[^${definition.raw}]\` is defined twice — first on line ${first}, again here.`,
      "Only the first definition is rendered and the second is dropped, so one of these two notes would never appear on the page.",
      "Give the second note its own id.",
    ]);
  }
}

export function checkFootnoteOrphans(tree: Root, file: VFile): void {
  const source = maskCode(tree, file);
  const { definitions, references } = markersIn(source);

  const defined = new Set(definitions.filter((one) => !malformed(one)).map((one) => one.key));
  const cited = new Set(references.filter((one) => !malformed(one)).map((one) => one.key));

  for (const reference of references) {
    if (malformed(reference) || defined.has(reference.key)) continue;

    report(file, pointAt(source, reference.index), FOOTNOTE_ORPHANS, [
      `\`[^${reference.raw}]\` has no definition.`,
      `An undefined reference is not rendered as a broken link: it renders as the literal characters \`[^${reference.raw}]\` in the middle of the sentence, which reads as a typo rather than as a missing note.`,
      `Add a definition line: \`[^${reference.raw}]: the text of the note.\``,
      "If this is not a footnote at all — a regular-expression character class, say — put it in backticks or escape the bracket as `\\[^…]`.",
    ]);
  }

  for (const definition of definitions) {
    if (malformed(definition) || cited.has(definition.key)) continue;

    report(file, pointAt(source, definition.index), FOOTNOTE_ORPHANS, [
      `\`[^${definition.raw}]\` is defined but never referenced.`,
      "A note with no reference is dropped from the rendered page entirely, so this sentence would not appear anywhere and nothing would say it had gone.",
      `Add \`[^${definition.raw}]\` at the point in the text the note belongs to, or delete the definition.`,
    ]);
  }
}

/** Markup only the pipeline is allowed to write. */
const GENERATED: { pattern: RegExp; what: string }[] = [
  { pattern: /data-footnote-ref/g, what: "data-footnote-ref" },
  { pattern: /data-footnotes/g, what: "data-footnotes" },
  { pattern: /data-footnote-backref/g, what: "data-footnote-backref" },
  { pattern: /class\s*=\s*"[^"]*\bfootnotes\b[^"]*"/g, what: 'class="footnotes"' },
];

export function checkFootnoteMarkup(tree: Root, file: VFile): void {
  const source = maskCode(tree, file);

  for (const { pattern, what } of GENERATED) {
    for (const hit of source.matchAll(pattern)) {
      report(file, pointAt(source, hit.index ?? 0), FOOTNOTE_MARKUP, [
        `\`${what}\` is written by hand here.`,
        "Footnote markup is generated by the markdown pipeline, so hand-written markup lands beside a generated list it is not part of, sharing ids with it, which sends the back link to the wrong reference.",
        "Write `[^1]` where the note belongs and `[^1]: the note` at the end of the file instead.",
        "`rehypeFootnotePreview` from @blocks-md/rehype upgrades what the pipeline emits, so the generated markup is the only markup the preview knows how to read.",
      ]);
    }
  }
}

export const remarkLintFootnoteIds = blocksRule(FOOTNOTE_IDS, checkFootnoteIds);
export const remarkLintFootnoteDuplicates = blocksRule(
  FOOTNOTE_DUPLICATES,
  checkFootnoteDuplicates,
);
export const remarkLintFootnoteOrphans = blocksRule(FOOTNOTE_ORPHANS, checkFootnoteOrphans);
export const remarkLintFootnoteMarkup = blocksRule(FOOTNOTE_MARKUP, checkFootnoteMarkup);
