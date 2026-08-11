/*
  blocks:tabs-structure — a tab set is a named choice between at least two
  panels, each opening with a real heading, and nothing else.

  Both authoring surfaces, because a rule enforced on one of them is not a
  rule: the directive form goes through the compiler itself (so the lint
  message and the build error are the same sentences), and hand-written
  `<blocks-tabs>` markup — the form a plain markdown page has to use when
  this package is not in the pipeline — is read out of the source the way
  registry/src/astro/tabs/guards.ts reads it.

  The four faults, and why each is a build-stopping one rather than a note:

  - NO LABEL. The tablist's accessible name is the only thing that says what
    is being chosen. Without it a screen reader announces an unnamed tab list
    and the reader infers the question from the answers.
  - FEWER THAN TWO PANELS. One tab is not a smaller choice: it is a button
    that cannot be moved off, and with the script blocked it is a heading
    with a border round it.
  - A PANEL WITH NO HEADING. This is the load-bearing one. The heading IS the
    tab's name — the runtime reads its text to build the button and then
    hides it, because at that point the button is the same word. A panel that
    lost its heading fails twice over: the set refuses to upgrade, and the
    served document has an unlabelled block in a run of labelled ones.
  - NESTING. Two rows of tabs on one screen means two roving tab orders and
    nothing telling a reader which row the arrow keys belong to.

  Every one of them renders as a page that looks finished.
*/

import type { Root, RootContent } from "mdast";
import type { VFile } from "vfile";

import { compileTabs, refuseNestedTabs, refuseOrphanTab } from "../directives/tabs.ts";
import { report } from "../message.ts";
import { blocksRule, reportRefusals } from "./rule.ts";
import { countOf, maskCode, pointAt, regionsOf } from "./source.ts";

export const TABS_STRUCTURE = "tabs-structure";

function isTabs(node: RootContent | Root | undefined): boolean {
  return node?.type === "containerDirective" && node.name === "tabs";
}

export function checkTabsStructure(tree: Root, file: VFile): void {
  /* A hand walk rather than `visit`, because two of the four faults are
     questions about ancestry: a panel outside a set, and a set anywhere
     under another set (the shape that actually gets written is a set inside
     a PANEL, which a parent-only check cannot see). */
  const walk = (parent: Root | RootContent, insideTabs: boolean): void => {
    if (!("children" in parent) || !Array.isArray(parent.children)) return;

    for (const child of parent.children as RootContent[]) {
      if (child.type !== "containerDirective") {
        walk(child, insideTabs);
        continue;
      }

      if (child.name === "tabs") {
        if (insideTabs) {
          reportRefusals(file, TABS_STRUCTURE, () => {
            refuseNestedTabs(file, child);
          });
        } else {
          reportRefusals(file, TABS_STRUCTURE, () => {
            compileTabs(file, child);
          });
        }

        walk(child, true);
        continue;
      }

      if (child.name === "tab" && !isTabs(parent)) {
        reportRefusals(file, TABS_STRUCTURE, () => {
          refuseOrphanTab(file, child);
        });
      }

      walk(child, insideTabs);
    }
  };

  walk(tree, false);
  checkTabsMarkup(tree, file);
}

/** The hand-written half: `<blocks-tabs>` written into the markdown. */
function checkTabsMarkup(tree: Root, file: VFile): void {
  const source = maskCode(tree, file);
  if (!/<blocks-tabs\b/.test(source)) return;

  /* A depth scan rather than "an opener, then another opener": two ordinary
     sets on one page have exactly that shape, and counting closers does not
     tell a nested pair from a sequential one either. Depth does. */
  let depth = 0;

  for (const token of source.matchAll(/<(\/?)(blocks-tabs)\b/g)) {
    if (token[1] === "/") {
      depth = Math.max(0, depth - 1);
      continue;
    }

    depth += 1;
    if (depth < 2) continue;

    report(file, pointAt(source, token.index ?? 0), TABS_STRUCTURE, [
      "A tab set is nested inside another tab set.",
      "Two rows of tabs means two roving tab orders on one screen, and nothing tells a reader which row the arrow keys are moving in.",
      "Put the inner set after the outer one, or fold the second level away with a disclosure.",
    ]);
  }

  for (const region of regionsOf(source, /<blocks-tabs\b/)) {
    const place = pointAt(source, region.index);
    const named = /<blocks-tabs\b[^>]*\blabel\s*=\s*("\s*[^"\s][^"]*"|'\s*[^'\s][^']*')/.test(
      region.text,
    );

    if (!named) {
      report(file, place, TABS_STRUCTURE, [
        "This `<blocks-tabs>` has no label.",
        'The label names the whole set, which is the QUESTION the tabs are answers to: label="Platform", rather than leaving the reader to infer it from "iOS" and "Android".',
        "It becomes the tab list's accessible name, and without it the group announces as unnamed.",
        "See docs/components/tabs.md.",
      ]);
    }

    const panels = countOf(region.text, /class\s*=\s*["'][^"']*\bblocks-tabs__panel\b[^"']*["']/);

    if (panels < 2) {
      report(file, place, TABS_STRUCTURE, [
        `This \`<blocks-tabs>\` has ${panels === 0 ? "no panels" : "a single panel"}.`,
        "One tab is not a choice: the picker would be a single button that cannot be moved off, and with the script blocked it is a heading with a border round it.",
        'Write at least two `<section class="blocks-tabs__panel">`, or fold one block of content away with a disclosure.',
      ]);
      continue;
    }

    const headings = countOf(
      region.text,
      /class\s*=\s*["'][^"']*\bblocks-tabs__heading\b[^"']*["']/,
    );

    if (headings < panels) {
      report(file, place, TABS_STRUCTURE, [
        `This \`<blocks-tabs>\` has ${panels} panels and only ${headings} of them open with a heading.`,
        "The heading is the tab's name: the script reads its text to build the button and then hides it, because at that point the button is the same word.",
        "Without it there is no name to build a tab from, so the set stays a plain run of sections and one of those sections has nothing saying what it is.",
        'Give each panel a heading carrying class="blocks-tabs__heading". Copy the whole block from docs/components/tabs.md rather than trimming an existing one.',
      ]);
    }
  }
}

export const remarkLintTabsStructure = blocksRule(TABS_STRUCTURE, checkTabsStructure);
