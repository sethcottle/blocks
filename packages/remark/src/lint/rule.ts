/*
  One shape for every rule in this package.

  Each rule is a plain `(tree, file) => void` that files messages, wrapped by
  `unified-lint-rule` so it behaves like every other remark-lint rule:
  configurable severity (`false`, `[1]`, `["error"]`), a `ruleId` and a
  `source` on every message, and therefore support for reporters, `--frail`,
  and per-file `<!--lint disable …-->` comments through `remark-message-control`.

  The checker is exported alongside the plugin because the umbrella
  (`remarkBlocksLint`) runs the checkers directly: it needs to run them in a
  fixed order and, in its build-guard mode, to escalate the first message
  into a thrown error. Two entry points, one implementation.
*/

import type { Root } from "mdast";
import { lintRule } from "unified-lint-rule";
import type { VFile } from "vfile";

import { BlocksRefusal, report } from "../message.ts";

/** What every rule in this package is, underneath. */
export type Checker = (tree: Root, file: VFile, options?: unknown) => void;

/** Where a reader is sent for the whole rule set. */
export const RULE_DOCS = "https://github.com/sethcottle/blocks/blob/main/docs/packages/remark.md";

/**
 * Wraps a checker as a remark-lint rule.
 *
 * The origin is `blocks:<id>`, so messages carry `source: "blocks"` and
 * `ruleId: "<id>"` — the same `source` the thrown build errors use, which
 * means one filter catches everything this package says.
 */
export function blocksRule(id: string, check: Checker) {
  return lintRule<Root, unknown>(
    { origin: `blocks:${id}`, url: RULE_DOCS },
    (tree, file, options) => {
      check(tree, file, options);
    },
  );
}

/**
 * Runs a piece of the directive compiler and turns its refusal into a
 * message instead of an exception.
 *
 * This is what stops the two channels drifting. The compiler throws — it
 * has to, because a directive it does not understand cannot be passed
 * through — and the lint rules re-file the SAME sentences at the SAME
 * place under a rule id. There is one explanation of each fault in the
 * codebase, and both paths read it out.
 *
 * The compile functions never mutate the tree they read, which is what
 * makes running one for its refusals alone a safe thing to do; there is a
 * test asserting exactly that.
 */
export function reportRefusals(file: VFile, ruleId: string, run: () => void): void {
  try {
    run();
  } catch (error) {
    if (error instanceof BlocksRefusal) {
      report(file, error.place, ruleId, error.sentences);
      return;
    }

    throw error;
  }
}
