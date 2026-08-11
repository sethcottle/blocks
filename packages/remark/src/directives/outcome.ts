/*
  `::outcome{value="41%" label="fewer failed verifications" basis="against
  the 2022 baseline"}` → one paragraph containing one sentence.

  That sentence IS the component. The failure it exists to prevent is the
  stat block every case study ships: three boxes, a big number in each, a
  caption under it, and no baseline anywhere — evidence-shaped, carrying
  none, and to a screen reader worse still, because the number and its
  caption are separate blocks with nothing joining them. "Forty one percent."
  "Failed verifications." Two fragments, no claim.

  So the markup is a single `<p>` holding real commas and a real full stop,
  and the hierarchy is painted on top by CSS. Two consequences land in this
  file:

  - `basis` is REQUIRED. It is the field most components would have made
    optional, and it is precisely the one that gets dropped when the real
    comparison turns out to be inconvenient.
  - trailing punctuation on `label` or `basis` is REFUSED rather than
    trimmed. The markup writes the comma between the parts and the stop at
    the end, so an author supplying one too produces "verifications,,
    against" — and quietly editing somebody's copy is how a surface ends up
    with a rule nobody knows about.

  A leaf directive (two colons, one line) rather than a container, because
  there is no slot: every word of the sentence is an attribute, and content
  between fences would have nowhere to go.
*/

import type { Properties } from "hast";
import type { RootContent } from "mdast";
import type { VFile } from "vfile";

import { type BlocksElement, classList, element, text } from "../element.ts";
import { blocksError } from "../message.ts";
import {
  type Attributes,
  assertKnownAttributes,
  attributesOf,
  requiredText,
} from "./attributes.ts";
import type { BlocksDirective } from "./nodes.ts";

export const OUTCOME_ATTRIBUTES = ["value", "label", "basis"] as const;

const RENAMED: Record<string, string> = {
  figure: "value",
  number: "value",
  stat: "value",
  caption: "label",
  baseline: "basis",
  source: "basis",
};

/** Reads and refuses the attribute half; shared with the lint rule. */
export function readOutcome(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes = attributesOf(node),
): {
  value: string;
  label: string;
  basis: string;
  className: string | undefined;
  id: string | undefined;
} {
  assertKnownAttributes(file, node, attributes, OUTCOME_ATTRIBUTES, RENAMED);

  const value = requiredText(file, node, attributes, "value", [
    'The figure, written exactly as it should read: `{value="41%"}`, `{value="3.2x"}`, `{value="11 seconds"}`.',
  ]);

  const label = requiredText(file, node, attributes, "label", [
    'What the figure measures, continuing straight on from it with no leading article: `{label="fewer failed verifications"}`.',
  ]);

  const basis = requiredText(file, node, attributes, "basis", [
    "What it is measured against, or over what span.",
    "A figure with no baseline and no period is a number rather than a result, and it reads as evidence while carrying none.",
    'Say what it is measured against: `{basis="against the 2022 baseline"}`, `{basis="over six months of live traffic"}`.',
  ]);

  for (const [name, written] of [
    ["label", label],
    ["basis", basis],
  ] as const) {
    const trimmed = written.trim();
    if (!/[.,;:]$/.test(trimmed)) continue;

    blocksError(file, node, [
      `\`${name}\` ends in punctuation ("${trimmed}").`,
      "The block writes the comma between the parts and the full stop at the end, so this would double it.",
      "Drop the trailing character.",
    ]);
  }

  return { value, label, basis, className: attributes.class, id: attributes.id };
}

/** One inline span of the sentence. */
function span(classes: string[], part: string, children: RootContent[]): BlocksElement {
  return element("span", { className: classes, dataBlocksPart: part }, children);
}

/** The served markup, byte-for-byte what `<Outcome>` renders. */
export function compileOutcome(file: VFile, node: BlocksDirective): RootContent {
  if (node.type !== "leafDirective") {
    blocksError(file, node, [
      "`outcome` is a one-line directive: every part of the sentence is an attribute, so there is nothing for a block form to wrap.",
      'Write `::outcome{value="41%" label="fewer failed verifications" basis="against the 2022 baseline"}` on its own line.',
    ]);
  }

  if (node.children.length > 0) {
    blocksError(file, node, [
      "`outcome` takes no content.",
      "The whole block is one sentence built from `value`, `label` and `basis`, and there is no slot for anything else — what you wrote in brackets would be dropped.",
      "Move the words into `label` or `basis`.",
    ]);
  }

  const { value, label, basis, className, id } = readOutcome(file, node);

  const properties: Properties = {
    className: classList(["blocks-outcome"], className),
    dataBlocksPart: "outcome",
  };
  if (id !== undefined) properties.id = id;

  /* A <p> with inline children, so the accessibility tree holds one
     paragraph of continuous text rather than three siblings. The single
     space after the value span is load-bearing and was measured before it
     was added: the value renders as a block either way, but without the
     space the paragraph's flat text is "41%fewer failed verifications", and
     a block boundary is a line break to most assistive technology while
     being a word boundary to none of it. */
  return element("p", properties, [
    span(["blocks-outcome__value", "blocks-tabular"], "outcome-value", [text(value)]),
    text(" "),
    span(["blocks-outcome__claim"], "outcome-claim", [
      span(["blocks-outcome__label"], "outcome-label", [text(label)]),
      text(", "),
      span(["blocks-outcome__basis"], "outcome-basis", [text(basis)]),
      text("."),
    ]),
  ]);
}
