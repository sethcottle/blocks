/*
  The guard shape, at pipeline level.

  conventions §8: accessibility invariants are BUILD ERRORS with corrective
  messages, not lint warnings, and the message names the file and prints the
  fix. In an Astro skin that is `throw new Error("<Figure> (src): …")`. In a
  unified pipeline the equivalent already exists and is better: `file.fail()`
  throws a VFileMessage carrying the file path AND the node's line and
  column, which every unified reporter formats as
  `src/content/posts/x.md:12:3  error  …  blocks:figure:alt  @blocks-md/rehype`.

  So a refusal here is `file.fail`, a note is `file.message`, and both carry a
  `ruleId` a consumer can grep, silence, or route. One line per sentence
  joined with spaces, like the skins' guards, because a reporter re-wraps the
  text anyway and a message formatted over several lines arrives as a run-on.
*/

import type { Element, Root, RootContent } from "hast";
import type { VFile } from "vfile";

/** The npm package name every message is attributed to. */
export const SOURCE = "@blocks-md/rehype";

/** What a rule does when it finds what it is looking for. */
export type Severity = "error" | "warn" | "ignore";

type Positioned = Element | Root | RootContent | undefined;

function place(node: Positioned): Element["position"] | undefined {
  return node?.position;
}

/**
 * Refuses the build, naming the file, the line, and the fix.
 *
 * @param file   The vfile being processed (its `path` names the file).
 * @param node   The node the refusal is about — supplies line and column.
 * @param ruleId A stable, greppable id: `blocks:<plugin>:<rule>`.
 * @param lines  One sentence per entry; joined with spaces.
 */
export function refuse(file: VFile, node: Positioned, ruleId: string, lines: string[]): never {
  file.fail(lines.join(" "), { place: place(node), ruleId, source: SOURCE });
  /* file.fail always throws; this is unreachable and exists so the function
     is typed `never` for control-flow analysis in callers. */
  throw new Error(lines.join(" "));
}

/** A non-fatal note through the same channel, with the same ids. */
export function note(file: VFile, node: Positioned, ruleId: string, lines: string[]): void {
  const message = file.message(lines.join(" "), {
    place: place(node),
    ruleId,
    source: SOURCE,
  });
  /* Explicitly not fatal: unified treats `null` as "informational, do not
     fail the build" and `false` as "warning". A warning is what this is. */
  message.fatal = false;
}

/** Applies a configured severity: refuse, note, or say nothing. */
export function report(
  severity: Severity,
  file: VFile,
  node: Positioned,
  ruleId: string,
  lines: string[],
): void {
  if (severity === "error") refuse(file, node, ruleId, lines);
  if (severity === "warn") note(file, node, ruleId, lines);
}

/**
 * The one legal way to merge string layers (DECISIONS.md entry 11, restated
 * for this package): a plain spread lets an explicit `{ key: undefined }` —
 * which `Partial<T>` permits and conditional object building produces
 * naturally — clobber a default and put an empty string into a document.
 */
export function mergeStrings<T extends object>(
  defaults: T,
  ...layers: Array<Partial<T> | null | undefined>
): T {
  const merged: T = { ...defaults };
  /* The bag view exists because an interface has no index signature, and the
     strings surfaces are interfaces so their members can carry the
     documentation a translator reads. */
  const bag = merged as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaults) bag[key] = value;
    }
  }
  return merged;
}

/**
 * A deterministic per-file id sequence.
 *
 * Ids only have to be unique within one document, and a counter keeps built
 * HTML byte-stable between builds — a randomUUID here would make every build
 * a full-site diff and bury real changes (the figure skin's nextFigureId
 * device, which this is a port of). The counter is per transform call, not
 * module-scoped, so two files never influence each other's output.
 */
export function idSequence(prefix: string): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `${prefix}-${n}`;
  };
}
