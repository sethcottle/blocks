/*
  One `#id` per document.

  Every directive in this package accepts `id` (or the `#name` shortcut) and
  writes it straight onto the element it emits — `<Callout>` and `<Tabs>`
  have no `id` prop at all, so this is a surface only the markdown path
  exposes, and it exposes it with nothing checking that two blocks did not
  claim the same one. Copy a callout, keep its `#limits`, change the words:
  the page ships two elements with one id and looks finished.

  WHAT THAT COSTS, in the order it bites:

  - A fragment link (`#limits`, a shared deep link, a table of contents row)
    resolves to the first match. The second block is unreachable by the name
    the author gave it.
  - `document.getElementById` is the same story for anything scripted.
  - On tab panels it is worse than unreachable, it is WRONG. The tabs
    behaviour preserves author ids (`if (!panel.id) panel.id = …`) and then
    copies each panel's id into its tab's `aria-controls`. Two panels with
    one id means both tabs advertise the same target, so assistive
    technology resolves the second tab to the FIRST panel — a tab wired to a
    panel it does not own, which is the exact failure the runtime's own
    single-writer discipline exists to prevent.

  None of that is visible in a diff, on screen, or in the served document
  read straight through. So it is a refusal, in the shape the footnote
  duplicate rule already uses: name the id, name the line the first one is
  on, and say to rename one.

  DOCUMENT ORDER, and ids are compared exactly. `visit` walks preorder, so
  "first on line N" is the one an author reads first. HTML ids are
  case-sensitive, so `#Limits` and `#limits` are two ids and are left alone.
  Only this package's own directive names are counted: a `:::youtube{#x}` a
  consumer's other plugin owns is not this plugin's element to refuse.
*/

import type { Root } from "mdast";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { blocksError, pointOf } from "../message.ts";
import { attributesOf } from "./attributes.ts";
import type { BlocksDirective } from "./nodes.ts";

/** A second directive claiming an id an earlier one already wrote. */
export interface IdConflict {
  /** The later directive — the one the message points at. */
  node: BlocksDirective;
  /** The id both of them carry, as written. */
  id: string;
  /** The line the first one is on. */
  first: number;
}

function isDirective(node: { type: string }): node is BlocksDirective {
  return (
    node.type === "containerDirective" ||
    node.type === "leafDirective" ||
    node.type === "textDirective"
  );
}

/**
 * Every id claimed twice, in document order.
 *
 * Returned rather than thrown so both channels can use it: the compiler
 * refuses the first conflict, and the lint rule files all of them.
 *
 * @param names   The directive names this package owns.
 * @param ignore  Names another plugin in the pipeline owns.
 */
export function duplicateIds(
  tree: Root,
  names: readonly string[],
  ignore: ReadonlySet<string> = new Set(),
): IdConflict[] {
  const owned = new Set(names);
  const seen = new Map<string, number>();
  const conflicts: IdConflict[] = [];

  visit(tree, (node) => {
    if (!isDirective(node)) return;
    if (!owned.has(node.name) || ignore.has(node.name)) return;

    const id = attributesOf(node).id?.trim();
    if (id === undefined || id === "") return;

    const first = seen.get(id);
    if (first === undefined) {
      seen.set(id, pointOf(node).line);
      return;
    }

    conflicts.push({ node, id, first });
  });

  return conflicts;
}

/** The refusal, in the compiler's voice. */
export function refuseDuplicateId(file: VFile, conflict: IdConflict): never {
  const panel = conflict.node.name === "tab";

  blocksError(file, conflict.node, [
    `\`#${conflict.id}\` is used twice — first on line ${conflict.first}, again here.`,
    "Two elements with one id is not a duplicate name, it is a broken one: a fragment link, a contents row, and `getElementById` all reach the first and never the second.",
    panel
      ? "On a tab panel it is worse than unreachable: the runtime keeps author ids and copies each panel's into its tab's `aria-controls`, so the second tab points at the first panel and a reader following it lands in the wrong place."
      : "",
    "Give one of them its own id.",
  ]);
}
