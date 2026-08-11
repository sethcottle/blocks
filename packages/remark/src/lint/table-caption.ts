/*
  blocks:table-caption — a data table has a name, or it does not ship.

  THIS IS THE ONE RULE IN THE PACKAGE THAT REFUSES ORDINARY MARKDOWN, and it
  does so deliberately. GFM table syntax has nowhere to put a `<caption>`,
  so every table written that way is an unnamed table and there is no
  attribute to add. An unnamed data table announces its shape rather than
  its subject — a reader hears "table, 6 columns, 14 rows" and has to infer
  what it is a table OF from the cells — and the kit's scroll region borrows
  the caption for its own accessible name, so without one the focusable
  wrapper announces nothing at all.

  The alternative to refusing it is a content directory full of tables
  assistive technology can enter and not identify, which is the state most
  markdown sites are in.

  The delimiter row is what identifies a GFM table in the source, and it is
  matched rather than the `table` node visited, so the rule works in a
  pipeline with no `remark-gfm` in it — where the same rows render as a
  paragraph full of pipes, which is its own kind of wrong. When `remark-gfm`
  IS present the node is visited too, and the two are de-duplicated by line.
*/

import type { Root } from "mdast";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { report } from "../message.ts";
import { blocksRule } from "./rule.ts";
import { maskCode, pointAt } from "./source.ts";

export const TABLE_CAPTION = "table-caption";

/* The served shape, printed so the fix is copy-pasteable rather than a
   description of one. One line per element, because a build error arrives
   as a run-on whatever this does. */
const TABLE_FORM =
  '<blocks-prose-table class="blocks-prose-table" data-blocks-part="prose-table"> <div class="blocks-prose-table__scroll" data-blocks-part="prose-table-scroll" data-blocks-scroller role="group" tabindex="0" aria-labelledby="t1-caption" aria-describedby="t1-hint"> <table class="blocks-prose-table__table"><caption id="t1-caption" class="blocks-prose-table__caption">What this table shows</caption> …rows… </table> </div> <span id="t1-hint" class="blocks-visually-hidden" data-blocks-scroll-hint>Scrolls sideways. While it is focused, the arrow keys scroll it.</span> </blocks-prose-table>';

/*
  A GFM delimiter row: pipes, dashes, optional alignment colons, nothing
  else. Requiring at least one pipe AND at least one dash keeps a thematic
  break (`---`) and a YAML fence out of the match, which makes a false
  positive in prose essentially impossible.
*/
const DELIMITER = /^[ \t]{0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/gm;

export function checkTableCaption(tree: Root, file: VFile): void {
  const source = maskCode(tree, file);
  const reported = new Set<number>();

  const refuseMarkdownTable = (line: number, place: Parameters<typeof report>[1]) => {
    if (reported.has(line)) return;
    reported.add(line);

    report(file, place, TABLE_CAPTION, [
      "A markdown table has no caption, and its syntax cannot carry one.",
      'An unnamed data table announces its shape and not its subject: a reader hears "table, 6 columns, 14 rows" and has to infer what it is a table of from the cells.',
      "Write the table as HTML with a `<caption>` as the table's first child, inside the component's served markup:",
      TABLE_FORM,
      'In .astro or .mdx, use `<ProseTable caption="…">` instead, which writes all of that for you.',
      "If the title should not be visible, give the caption the class `blocks-visually-hidden` — it is still the table's name.",
    ]);
  };

  /* The tree half: present only when remark-gfm parsed the table. */
  visit(tree, (node) => {
    if (node.type !== "table") return;
    const line = node.position?.start.line ?? 1;
    refuseMarkdownTable(line, node);
  });

  /* The source half: the same tables in a pipeline with no GFM support, and
     the delimiter row is what names them. */
  for (const hit of source.matchAll(DELIMITER)) {
    const raw = hit[0];
    if (!raw.includes("|") || !raw.includes("-")) continue;

    const place = pointAt(source, hit.index ?? 0);
    /* The node's position is the table's first row; the delimiter row is the
       second. Both are "this table", so one report per table wins. */
    refuseMarkdownTable(place.line - 1, place);
  }

  /* The hand-written half. */
  for (const hit of source.matchAll(/<table\b[^>]*>/g)) {
    const index = hit.index ?? 0;
    const closed = source.indexOf("</table>", index);
    const inner = source.slice(index, closed === -1 ? undefined : closed);

    if (!/<caption\b/i.test(inner)) {
      report(file, pointAt(source, index), TABLE_CAPTION, [
        "This `<table>` has no `<caption>`.",
        "An unnamed data table announces its shape and not its subject, and the scroll region around it borrows the caption for its own name, so without one the focusable wrapper announces nothing at all.",
        'Add `<caption id="…" class="blocks-prose-table__caption">…</caption>` as the table\'s first child and point the wrapper\'s `aria-labelledby` at it.',
      ]);
      continue;
    }

    /* A caption with nothing in it is the same defect wearing the element:
       the table has a name that says nothing, and the scroll region borrows
       it. Tags inside are stripped before the emptiness test so a caption
       made of an <em> still counts as text. */
    const captionText = /<caption\b[^>]*>([\s\S]*?)<\/caption>/i.exec(inner)?.[1] ?? "";
    if (captionText.replace(/<[^>]*>/g, "").trim() === "") {
      report(file, pointAt(source, index), TABLE_CAPTION, [
        "This `<table>`'s `<caption>` is empty.",
        "A blank caption is a name that says nothing, and it is also the scroll region's name, so the wrapper announces as an unnamed group.",
        "Write what the table shows, or drop the table if there is nothing to say about it.",
      ]);
    }
  }
}

export const remarkLintTableCaption = blocksRule(TABLE_CAPTION, checkTableCaption);
