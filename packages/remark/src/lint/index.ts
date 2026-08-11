/*
  remarkBlocksLint — the whole rule set, and the switch between "lint" and
  "build guard".

  The kit's position (conventions §8, AGENTS.md non-negotiable 6) is that
  accessibility invariants are BUILD ERRORS with corrective messages, not
  lint warnings. That is why `severity` defaults to `"error"`: dropped into
  an Astro config or a build script with no options, this plugin refuses to
  build a document with an unnamed table, an orphaned footnote, a bare
  image, or a colour-only callout in it, and prints the fix.

  `severity: "warn"` is the other honest mode, for the two cases where
  stopping a build is the wrong tool: a repository being brought up to the
  standard a file at a time, and an editor or CI reporter that wants every
  fault in one pass rather than the first one. Nothing about the rules
  changes between the modes — same checks, same wording, same places — only
  what happens at the end.

  Each rule is also exported on its own as an ordinary remark-lint rule
  (`remark-lint-*` config, `<!--lint disable-->` comments, reporters,
  `--frail`), which is what makes this usable from a `.remarkrc` in a
  repository that has no build at all.
*/

import type { Root } from "mdast";
import remarkDirective from "remark-directive";
import type { Plugin } from "unified";
import type { VFile } from "vfile";

import { at } from "../message.ts";
import { checkCalloutChannels } from "./callout-channels.ts";
import { checkDirectiveShape } from "./directive-shape.ts";
import {
  checkFootnoteDuplicates,
  checkFootnoteIds,
  checkFootnoteMarkup,
  checkFootnoteOrphans,
} from "./footnotes.ts";
import { checkNoBareImage } from "./no-bare-image.ts";
import type { Checker } from "./rule.ts";
import { checkTableCaption } from "./table-caption.ts";
import { checkTabsStructure } from "./tabs-structure.ts";

/**
 * The rules, in the order they run.
 *
 * Order is not cosmetic. Whitespace footnote ids are reported before the
 * orphan rules, because a mistyped id makes both halves of the pair look
 * like orphans of each other and the useful message is the one that names
 * the real fault. Directive shape runs last so the named component rules
 * get first say on the directives they own.
 */
export const BLOCKS_RULES: ReadonlyArray<{ id: string; check: Checker }> = [
  { id: "footnote-ids", check: checkFootnoteIds },
  { id: "footnote-duplicates", check: checkFootnoteDuplicates },
  { id: "footnote-orphans", check: checkFootnoteOrphans },
  { id: "footnote-markup", check: checkFootnoteMarkup },
  { id: "no-bare-image", check: checkNoBareImage },
  { id: "table-caption", check: checkTableCaption },
  { id: "callout-channels", check: checkCalloutChannels },
  { id: "tabs-structure", check: checkTabsStructure },
  { id: "directive-shape", check: checkDirectiveShape },
];

/** Every rule id this package can report under. */
export const BLOCKS_RULE_IDS = BLOCKS_RULES.map((rule) => rule.id);

export type BlocksRuleSeverity = "error" | "warn" | "off" | boolean;

export interface RemarkBlocksLintOptions {
  /**
   * What a fault does. `"error"` (the default) throws on the first one,
   * which fails the build the pipeline is running inside; `"warn"` files
   * every fault as a vfile message and lets the process continue.
   */
  severity?: "error" | "warn" | undefined;
  /** Per-rule overrides, keyed by rule id. */
  rules?: Readonly<Record<string, BlocksRuleSeverity>> | undefined;
  /** Directive names another plugin owns — same meaning as `remarkBlocks`. */
  ignore?: readonly string[] | undefined;
}

function severityOf(
  id: string,
  options: RemarkBlocksLintOptions | undefined,
): "error" | "warn" | "off" {
  const override = options?.rules?.[id];

  if (override === false || override === "off") return "off";
  if (override === "warn") return "warn";
  if (override === "error") return "error";

  return options?.severity ?? "error";
}

/**
 * The whole rule set as one plugin.
 *
 * It adds `remark-directive` for the same reason `remarkBlocks` does: the
 * directive-aware rules need directive nodes to exist, and unified
 * de-duplicates plugins by identity, so a pipeline that adds it explicitly
 * still gets exactly one copy of the syntax extension.
 *
 * ORDER IN THE CHAIN MATTERS. Put this BEFORE `remarkBlocks` — after it,
 * the directives have already been compiled into elements and the
 * directive-aware rules have nothing left to read (the compiler will
 * have refused the same faults anyway, by throwing).
 */
const remarkBlocksLint: Plugin<[RemarkBlocksLintOptions?], Root> = function remarkBlocksLint(
  options,
) {
  this.use(remarkDirective);

  return (tree: Root, file: VFile) => {
    let escalate: string | undefined;

    for (const rule of BLOCKS_RULES) {
      const severity = severityOf(rule.id, options);
      if (severity === "off") continue;

      const before = file.messages.length;
      rule.check(tree, file, { ignore: options?.ignore });

      for (const message of file.messages.slice(before)) {
        message.ruleId = rule.id;
        message.source = "blocks";
        message.fatal = severity === "error";

        if (severity === "error" && escalate === undefined) {
          escalate = `${at(file, message.place ?? undefined)} ${message.reason}`;
        }
      }
    }

    /* Every fault is filed before the first one is thrown, so a reporter
       that catches the error still has the whole list on the file. */
    if (escalate !== undefined) throw new Error(escalate);
  };
};

export { remarkBlocksLint };
