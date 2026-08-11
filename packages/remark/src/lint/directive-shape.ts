/*
  blocks:directive-shape — everything the compiler would refuse, reported as
  a message instead of thrown.

  The rule exists for the pipeline that lints without compiling: a
  repository checked by `remark-cli` in CI, an editor extension, a review
  bot. There the directives are still just directives, and the faults are
  still the same faults — a `:::disclosure` with a blank summary, an
  `::outcome` with no basis, a `:::pull-quote` whose role names nobody, a
  misspelt directive name, a leftover `:::` fence.

  It runs the actual compile functions and re-files what they refuse (see
  `reportRefusals`), so there is exactly one wording per fault in this
  codebase and no chance of the lint layer explaining something differently
  from the build layer.

  WHAT "callout and tabs are covered elsewhere" ACTUALLY MEANS, because the
  first version of this file got it wrong and the gap was the whole reason
  the rule exists. `blocks:callout-channels` inspects `containerDirective`
  nodes named `callout`; `blocks:tabs-structure` descends `containerDirective`
  nodes only. Neither of them can see a kit name written in the WRONG SHAPE —
  `::callout{type=note}`, `:callout{type=note}` mid-sentence, `::tab`,
  `::tabs` — and the compiler refuses every one of those. Handing the three
  names over unconditionally therefore let the build-guard mode pass a
  document that ships the anonymous `<div>` this package exists to refuse,
  while `remarkBlocks` threw on the identical bytes. So the hand-over is
  conditional on the node type those rules read, and a mis-shaped kit
  directive falls through to the compiler's own words below.
*/

import type { Parents, Root, RootContent } from "mdast";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";
import { compileCallout } from "../directives/callout.ts";
import { compileDisclosure } from "../directives/disclosure.ts";
import { duplicateIds, refuseDuplicateId } from "../directives/ids.ts";
import { DIRECTIVE_NAMES, refuseUnknown } from "../directives/index.ts";
import type { BlocksDirective } from "../directives/nodes.ts";
import { compileOutcome } from "../directives/outcome.ts";
import { compilePullQuote } from "../directives/pull-quote.ts";
import {
  compileTabs,
  isStrayFence,
  refuseOrphanTab,
  refuseStrayFence,
} from "../directives/tabs.ts";
import { blocksRule, reportRefusals } from "./rule.ts";

export const DIRECTIVE_SHAPE = "directive-shape";

/** Owned by `blocks:callout-channels` and `blocks:tabs-structure`. */
const ELSEWHERE = new Set(["callout", "tabs", "tab"]);

const COMPILERS: Record<string, (file: VFile, node: BlocksDirective) => unknown> = {
  disclosure: compileDisclosure,
  outcome: compileOutcome,
  "pull-quote": compilePullQuote,
};

/**
 * The same three names in the shape their own rules cannot read.
 *
 * Each entry is the function `remarkBlocks` reaches for on that node, so the
 * message is the compiler's, word for word: `compileCallout` and
 * `compileTabs` open with "is a block directive: …", and a `tab` that never
 * reached a set is `refuseOrphanTab` — which is exactly what the walker does
 * with a `::tab` at the top level.
 */
const SHAPE_ONLY: Record<string, (file: VFile, node: BlocksDirective) => unknown> = {
  callout: compileCallout,
  tabs: compileTabs,
  tab: refuseOrphanTab,
};

export interface DirectiveShapeOptions {
  /** Directive names another plugin owns — same meaning as `remarkBlocks`. */
  ignore?: readonly string[] | undefined;
}

function strayFence(node: RootContent): boolean {
  if (node.type !== "paragraph" || node.children.length !== 1) return false;
  const only = node.children[0];
  return only !== undefined && only.type === "text" && isStrayFence(only.value);
}

/** Whether a node sits directly inside a `:::tabs`, which owns everything there. */
function insideTabs(parent: Parents | undefined): boolean {
  return parent !== undefined && parent.type === "containerDirective" && parent.name === "tabs";
}

export function checkDirectiveShape(tree: Root, file: VFile, options?: unknown): void {
  const ignore = new Set((options as DirectiveShapeOptions | undefined)?.ignore ?? []);

  visit(tree, (node, _index, parent) => {
    if (node.type === "paragraph") {
      if (strayFence(node)) {
        reportRefusals(file, DIRECTIVE_SHAPE, () => {
          refuseStrayFence(file, node);
        });
      }
      return;
    }

    if (
      node.type !== "containerDirective" &&
      node.type !== "leafDirective" &&
      node.type !== "textDirective"
    ) {
      return;
    }

    if (ignore.has(node.name)) return;

    /* The hand-over to the named rules, in the shape they read: a container
       `callout`/`tabs`/`tab`, and anything of those names sitting directly
       inside a set (where `compileTabs` refuses the lot as loose content
       under `blocks:tabs-structure`). Everything else falls through, so a
       `::callout` or a `:tab` is reported here rather than nowhere. */
    if (ELSEWHERE.has(node.name) && (node.type === "containerDirective" || insideTabs(parent))) {
      return;
    }

    const compile = COMPILERS[node.name] ?? SHAPE_ONLY[node.name];

    if (compile === undefined) {
      /* Text directives that are not ours are left alone: `:hover` in a
         sentence about CSS parses as one, and a kit cannot refuse the word
         `:hover` in prose. */
      if (node.type === "textDirective") return;

      reportRefusals(file, DIRECTIVE_SHAPE, () => {
        refuseUnknown(file, node);
      });
      return;
    }

    reportRefusals(file, DIRECTIVE_SHAPE, () => {
      compile(file, node);
    });
  });

  /* Last, and after the per-node faults, for the reason `remarkBlocks`
     orders it that way: a block with a borrowed id renders and is merely
     unreachable, while a block the compiler refuses does not render at all.
     Every conflict is filed rather than only the first — this is the lint
     channel, where the point is one pass over the whole document. */
  for (const conflict of duplicateIds(tree, DIRECTIVE_NAMES, ignore)) {
    reportRefusals(file, DIRECTIVE_SHAPE, () => {
      refuseDuplicateId(file, conflict);
    });
  }
}

export const remarkLintDirectiveShape = blocksRule(DIRECTIVE_SHAPE, checkDirectiveShape);
