/*
  @blocks-md/remark — the kit's markdown surface.

  Two halves that are meant to be used together:

  - `remarkBlocks` compiles five directives into the components' served
    markup, so a plain `.md` file gets callouts, disclosures, tab sets,
    outcomes and pull quotes without a component layer and without pasting
    forty lines of HTML mid-sentence.
  - `remarkBlocksLint` is the kit's guard philosophy in the pipeline:
    accessibility invariants as build errors with corrective messages, over
    markdown rather than over component props.

  Named exports only, no default export — a pipeline reads better when the
  plugin in it says what it is.
*/

export type { CalloutType } from "./directives/callout.ts";
export {
  CALLOUT_TYPES,
  CALLOUT_VARIANTS,
  compileCallout,
  readCallout,
} from "./directives/callout.ts";
export { compileDisclosure, readDisclosure } from "./directives/disclosure.ts";
export type { IdConflict } from "./directives/ids.ts";
export { duplicateIds, refuseDuplicateId } from "./directives/ids.ts";
export type { BlocksFileData, RemarkBlocksOptions } from "./directives/index.ts";
export { DIRECTIVE_NAMES, refuseUnknown, remarkBlocks } from "./directives/index.ts";
export type { BlocksDirective } from "./directives/nodes.ts";
export { compileOutcome, readOutcome } from "./directives/outcome.ts";
export { compilePullQuote, readPullQuote } from "./directives/pull-quote.ts";
export { compileTabs, readTab, readTabs } from "./directives/tabs.ts";
export type { BlocksElement } from "./element.ts";
export { checkCalloutChannels, remarkLintCalloutChannels } from "./lint/callout-channels.ts";
export type { DirectiveShapeOptions } from "./lint/directive-shape.ts";
export { checkDirectiveShape, remarkLintDirectiveShape } from "./lint/directive-shape.ts";
export {
  checkFootnoteDuplicates,
  checkFootnoteIds,
  checkFootnoteMarkup,
  checkFootnoteOrphans,
  remarkLintFootnoteDuplicates,
  remarkLintFootnoteIds,
  remarkLintFootnoteMarkup,
  remarkLintFootnoteOrphans,
} from "./lint/footnotes.ts";
export type { BlocksRuleSeverity, RemarkBlocksLintOptions } from "./lint/index.ts";
export { BLOCKS_RULE_IDS, BLOCKS_RULES, remarkBlocksLint } from "./lint/index.ts";
export { checkNoBareImage, remarkLintNoBareImage } from "./lint/no-bare-image.ts";
export type { Checker } from "./lint/rule.ts";
export { checkTableCaption, remarkLintTableCaption } from "./lint/table-caption.ts";
export { checkTabsStructure, remarkLintTabsStructure } from "./lint/tabs-structure.ts";
export { BlocksRefusal } from "./message.ts";
