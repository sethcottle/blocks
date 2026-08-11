/*
  `:::callout{type=warning}` → the callout's served markup.

  The component's whole design is that the variant is stated three ways —
  a drawing, the variant's own printed word, and a border weight — so that a
  reader who cannot separate the hues still knows which kind of block they
  are in (WCAG 1.4.1). Two of those three channels are BYTES IN THE HTML,
  which is why this file carries the same icon table Callout.astro carries
  and emits the same `<svg>` beside the same word: a directive that rendered
  a bordered box with a class on it would be the colour-only callout the
  component refuses, wearing the kit's markup.

  The path data is Phosphor Icons regular weight (phosphoricons.com, MIT) on
  the shared `0 0 256 256` viewBox — `info`, `warning`, `lightbulb` — copied
  from registry/src/astro/callout/Callout.astro rather than imported,
  because registry/ is a copy-source distribution and is never published: a
  published plugin cannot depend on it. The cost is one place to update if a
  drawing is ever redrawn, and the test suite compares this output against
  the copy block in docs/components/callout.md so the two cannot drift
  quietly.

  `type`, not `variant`. The roadmap's shorthand wrote `variant=`; the
  component prop is `type`, and one name across `.astro`, `.mdx` and `.md`
  is worth more than matching a sketch — so `variant` is a refusal with the
  fix printed, not an alias (see attributes.ts).
*/

import type { Properties } from "hast";
import type { RootContent } from "mdast";
import type { VFile } from "vfile";

import { classList, element, rawElement, text } from "../element.ts";
import { blocksError } from "../message.ts";
import {
  type Attributes,
  assertKnownAttributes,
  attributesOf,
  optionalText,
  requiredText,
} from "./attributes.ts";
import type { BlocksDirective } from "./nodes.ts";

export const CALLOUT_TYPES = ["note", "warning", "insight"] as const;
export type CalloutType = (typeof CALLOUT_TYPES)[number];

/** Icon and word travel together, so a variant cannot arrive with only one. */
export const CALLOUT_VARIANTS: Record<CalloutType, { path: string; label: string }> = {
  /* Phosphor `info`. An aside the reader can take or leave. */
  note: {
    path: "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z",
    label: "Note",
  },
  /* Phosphor `warning`. A consequence, a limit, or a thing that bites. */
  warning: {
    path: "M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z",
    label: "Warning",
  },
  /* Phosphor `lightbulb`. Something the work taught that outlived it. */
  insight: {
    path: "M176,232a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,232Zm40-128a87.55,87.55,0,0,1-33.64,69.21A16.24,16.24,0,0,0,176,186v6a16,16,0,0,1-16,16H96a16,16,0,0,1-16-16v-6a16,16,0,0,0-6.23-12.66A87.59,87.59,0,0,1,40,104.49C39.74,56.83,78.26,17.14,125.88,16A88,88,0,0,1,216,104Zm-16,0a72,72,0,0,0-73.74-72c-39,.92-70.47,33.39-70.26,72.39a71.65,71.65,0,0,0,27.64,56.3A32,32,0,0,1,96,186v6h64v-6a32.15,32.15,0,0,1,12.47-25.35A71.65,71.65,0,0,0,200,104Zm-16.11-9.34a57.6,57.6,0,0,0-46.56-46.55,8,8,0,0,0-2.66,15.78c16.57,2.79,30.63,16.85,33.44,33.45A8,8,0,0,0,176,104a9,9,0,0,0,1.35-.11A8,8,0,0,0,183.89,94.66Z",
    label: "Insight",
  },
};

export const CALLOUT_ATTRIBUTES = ["type", "label"] as const;

/* Names that mean a real thing under a different spelling. Each gets a
   message that prints what to write instead of a guess. */
const RENAMED: Record<string, string> = {
  variant: "type",
  kind: "type",
  title: "label",
};

export function isCalloutType(value: string): value is CalloutType {
  return (CALLOUT_TYPES as readonly string[]).includes(value);
}

/**
 * Reads and refuses the attribute half, shared with the lint rule so a
 * pipeline running only the linter reports the same faults in the same
 * words as one running the compiler.
 */
export function readCallout(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes = attributesOf(node),
): { type: CalloutType; word: string; className: string | undefined; id: string | undefined } {
  assertKnownAttributes(file, node, attributes, CALLOUT_ATTRIBUTES, RENAMED);

  const type = requiredText(file, node, attributes, "type", [
    "It drives the drawing and the printed word together, which are the two channels that tell a reader which kind of callout this is without relying on colour.",
    "Write `:::callout{type=note}`, `{type=warning}`, or `{type=insight}`.",
  ]).trim();

  if (!isCalloutType(type)) {
    blocksError(file, node, [
      `\`type=${type}\` is not a callout variant.`,
      "Use `note`, `warning`, or `insight`, which are the three kinds this component has a drawing and a word for.",
      "A fourth variant is not a class away: it needs its own drawing and its own printed word, or it is a colour-only callout wearing the kit's markup.",
    ]);
  }

  const label = optionalText(file, node, attributes, "label", [
    "It is the printed word, and half of what makes the variant legible without colour.",
    'Use it when the variant is right about the kind and wrong about the subject — `{type=warning label="Known limit"}` — or leave it out for the default word.',
  ]);

  return {
    type,
    word: label ?? CALLOUT_VARIANTS[type].label,
    className: attributes.class,
    id: attributes.id,
  };
}

/** The served markup, byte-for-byte what `<Callout>` renders. */
export function compileCallout(file: VFile, node: BlocksDirective): RootContent {
  if (node.type !== "containerDirective") {
    blocksError(file, node, [
      "`callout` is a block directive: it wraps content, so it needs three colons and a closing fence.",
      "Write `:::callout{type=note}`, the prose, then `:::` on its own line.",
    ]);
  }

  const { type, word, className, id } = readCallout(file, node);
  const body = refuseBracketLabel(file, node, "label");

  if (body.length === 0) {
    blocksError(file, node, [
      "This callout has no content.",
      "An empty box with a word in it is not an aside; put the note between the opening `:::callout{…}` line and the closing `:::`.",
    ]);
  }

  const properties: Properties = {
    className: classList(["blocks-callout", `blocks-callout--${type}`], className),
    dataBlocksPart: "callout",
  };
  if (id !== undefined) properties.id = id;

  return element("div", properties, [
    /* The word is real text rather than an aria-label (conventions §5), and
         the svg is aria-hidden because it is the same word, drawn: labelling
         it would announce "warning Warning".

         The single space before the word is load-bearing and is measured
         rather than decorative — `.blocks-callout__label` is a flex
         container, so it changes nothing on screen and everything in the
         emitted bytes, which is what makes this path and the hand-written
         one the same document. */
    element("p", { className: ["blocks-callout__label"], dataBlocksPart: "callout-label" }, [
      rawElement(
        "svg",
        {
          className: ["blocks-callout__mark"],
          dataBlocksPart: "callout-mark",
          viewBox: "0 0 256 256",
          fill: "currentColor",
          ariaHidden: "true",
          focusable: "false",
        },
        [
          {
            type: "element",
            tagName: "path",
            properties: { d: CALLOUT_VARIANTS[type].path },
            children: [],
          },
        ],
      ),
      text(` ${word}`),
    ]),
    element("div", { className: ["blocks-callout__body"], dataBlocksPart: "callout-body" }, body),
  ]);
}

/**
 * `:::callout[Known limit]` is the other directive dialect's way of writing
 * a title, and it is refused here rather than accepted as a second spelling
 * of `label`.
 *
 * Refused rather than ignored, because ignoring it is the silent failure:
 * mdast-util-directive turns the bracketed text into an ordinary first
 * paragraph flagged `directiveLabel`, so an unhandled label would render as
 * the callout's opening sentence — text the author wrote as a heading,
 * silently demoted to body copy.
 *
 * THE ATTRIBUTE NAME IS PASSED IN, never derived from `node.name` here. Each
 * directive's word for the thing a bracket was reaching for is a fact only
 * that directive knows — `label` on callout and tabs/tab, `summary` on
 * disclosure, `who` on pull-quote, which has no `label` at all — and a
 * message that printed the wrong one would send an author straight into a
 * second refusal (`\`label\` is not an attribute of \`pull-quote\``). A fix
 * that is itself refused is not a fix, so the caller names it and every
 * caller's name is one `assertKnownAttributes` accepts.
 *
 * @param attribute  The attribute this directive carries the bracketed text
 *                   in, which is also the component's prop name for it.
 */
export function refuseBracketLabel(
  file: VFile,
  node: BlocksDirective,
  attribute: string,
): RootContent[] {
  const first = node.children[0];

  if (first && "data" in first && first.data && "directiveLabel" in first.data) {
    blocksError(file, node, [
      `\`${node.name}\` does not take a bracketed label.`,
      "The bracketed form would arrive as ordinary body text, so what you wrote as a title would render as the block's first sentence.",
      `Write the attribute instead — \`{${attribute}="…"}\` — which is the same name the component prop uses.`,
    ]);
  }

  return node.children as RootContent[];
}
