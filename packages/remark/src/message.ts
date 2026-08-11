/*
  How this package says no.

  conventions §8 and AGENTS.md non-negotiable 6: accessibility invariants are
  build errors with corrective messages, not lint warnings, and the message
  must NAME THE FILE and PRINT THE FIX. In a markdown pipeline "the file" is
  cheaper than it is in a component — the tree carries positions — so every
  message here also names the line and the column, in the `path:line:column`
  form editors and terminals linkify.

  Two channels, one wording:

  - `blocksError` throws. Directive compilation uses it, unconditionally,
    because a directive the plugin does not understand cannot be passed
    through: `:::calout{type=note}` reaching the page as a stray `<div>` is
    the silent failure the whole surface exists to remove.
  - `report` files a vfile message. The lint rules use it, so they behave
    like every other remark-lint rule (severity, `ruleId`, `source`,
    reporters, `--frail`), and the umbrella plugin escalates the same
    wording to a throw when it is configured as a build guard.

  The sentences are joined with spaces on purpose rather than laid out over
  several lines: Astro collapses newlines when it reports a prerender
  failure, so a message formatted as a block arrives as a run-on either way,
  and this reads the same in a terminal, in an editor's problems pane, and
  in the browser overlay. The house style is one sentence per clause: what
  is wrong, why it matters to a reader, then the exact thing to type.
*/

import type { Node, Point, Position } from "unist";
import type { VFile } from "vfile";
import type { VFileMessage } from "vfile-message";

/** Where a message points. A `Point` the caller may have had to compute. */
export type Place = Point | Position | Node;

/** The `source` field every message in this package carries. */
export const SOURCE = "blocks";

/**
 * What to call the file being processed.
 *
 * `file.path` is what a consumer set (Astro sets the real path; remark-cli
 * sets the argument). The fallback is never silently blank: a message that
 * names no file fails conventions §8 even when it is otherwise perfect.
 */
export function displayPath(file: VFile): string {
  return file.path ?? "<markdown source>";
}

/** The start point of anything with a position, or the top of the file. */
export function pointOf(place: Place | undefined): Point {
  if (!place) return { line: 1, column: 1 };
  if ("line" in place && typeof place.line === "number") return place;
  const position: Position | undefined =
    "start" in place ? (place as Position) : (place as Node).position;
  return position?.start ?? { line: 1, column: 1 };
}

/**
 * `path:line:column`, the prefix a thrown message carries.
 *
 * Lint messages do not need it — every reporter prints the place itself —
 * but a thrown build error is read raw, so it has to carry its own address.
 */
export function at(file: VFile, place: Place | undefined): string {
  const point = pointOf(place);
  return `${displayPath(file)}:${point.line}:${point.column}`;
}

/**
 * The point a character offset falls on.
 *
 * Needed because two of the rules read raw source rather than nodes — a
 * hand-written `<blocks-tabs>` arrives as one `html` node covering thirty
 * lines, and "line 30" for a fault on line 12 of it is the kind of nearly
 * right that costs an author more time than no line number at all.
 */
export function pointAtOffset(source: string, offset: number, from?: Point): Point {
  const before = source.slice(0, Math.max(0, offset));
  const lines = before.split("\n");
  const line = lines.length;
  const column = (lines[lines.length - 1] ?? "").length + 1;
  const base = from ?? { line: 1, column: 1 };

  /* Line 1 of a fragment continues the line the fragment started on, so its
     column is an offset from that line's column; every later line starts at
     column 1 of its own line. */
  return line === 1
    ? { line: base.line, column: base.column + column - 1 }
    : { line: base.line + line - 1, column };
}

/**
 * A refusal, carrying the parts a lint rule needs to re-file it.
 *
 * `.message` is already the whole thing — `path:line:column`, then the
 * sentences — so an uncaught one reads correctly in a terminal and in
 * Astro's overlay with nobody having to format it. The `place` and
 * `sentences` ride along so the lint layer can turn the SAME wording into
 * an ordinary vfile message instead of a thrown error, which is what keeps
 * the two channels from drifting into two different explanations of one
 * fault.
 */
export class BlocksRefusal extends Error {
  readonly place: Point;
  readonly sentences: string[];

  constructor(text: string, place: Point, sentences: string[]) {
    super(text);
    this.name = "BlocksRefusal";
    this.place = place;
    this.sentences = sentences;
  }
}

/**
 * A build error: named file, named line and column, then the fix.
 *
 * Thrown rather than returned. The unified processor lets it out of
 * `process()`, which fails the build the plugin is running inside.
 */
export function blocksError(file: VFile, place: Place | undefined, sentences: string[]): never {
  const point = pointOf(place);
  const written = sentences.filter(Boolean);
  throw new BlocksRefusal(`${at(file, point)} ${written.join(" ")}`, point, written);
}

/** Files a vfile message with this package's `source` and the given rule id. */
export function report(
  file: VFile,
  place: Place | undefined,
  ruleId: string,
  sentences: string[],
): VFileMessage {
  const message = file.message(sentences.filter(Boolean).join(" "), {
    place: pointOf(place),
    ruleId,
    source: SOURCE,
  });

  /* Non-fatal by default is remark-lint's contract (a warning a reporter
     prints and `--frail` escalates). The umbrella plugin flips this when it
     is configured as a build guard. */
  message.fatal = false;
  return message;
}
