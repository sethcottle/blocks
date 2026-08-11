/*
  blocks:callout-channels — every callout keeps all three of the channels
  that say which kind it is.

  The component's whole design is that the variant is carried by a drawing,
  by the variant's own printed word, and by a border weight — so that a
  reader who cannot separate the hues still knows what they are looking at
  (WCAG 1.4.1). Remove the colour entirely and the three variants are still
  three variants. That is the test, and the usual version of this component
  fails it: an amber box and a red box with the same layout are one cue, not
  three.

  A callout stripped down to its box is the likely way that gets lost — it
  is a copy of another one with the parts trimmed off — and it is invisible
  in a diff and invisible on screen to the person writing it. Which is
  precisely why it is a build error rather than a review comment.

  Both surfaces. Directive callouts go through the compiler, so a missing
  `type`, an invented variant, a blank `label`, or `variant=` instead of
  `type=` are reported in the compiler's own words. Hand-written callout
  markup is counted the way registry/src/astro/callout/guards.ts counts it:
  as many marks and labels as callouts, and a variant named on every opening
  tag.

  WHAT THE COUNTING HALF CANNOT DO, stated plainly: it can tell you a body
  has three callouts and only two labels, and it cannot tell you which of
  the three is bare. The message says so and names the file, which is enough
  in a file the person reading the error is already editing.
*/

import type { Root } from "mdast";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { compileCallout } from "../directives/callout.ts";
import { report } from "../message.ts";
import { blocksRule, reportRefusals } from "./rule.ts";
import { maskCode, pointAt, tagsIn } from "./source.ts";

export const CALLOUT_CHANNELS = "callout-channels";

/** Each part that must appear at least as often as the callout does. */
const PARTS: { className: string; missing: string }[] = [
  {
    className: "blocks-callout__mark",
    missing:
      'its icon (class="blocks-callout__mark"). The drawing and the word are the two things that tell a reader which kind of callout this is without relying on colour.',
  },
  {
    className: "blocks-callout__label",
    missing:
      'its visible label (class="blocks-callout__label"). Without the word, the only thing left saying "warning" rather than "note" is a border, which is not a cue.',
  },
];

const VARIANT = /^blocks-callout--(note|warning|insight)$/;

export function checkCalloutChannels(tree: Root, file: VFile): void {
  visit(tree, (node) => {
    if (node.type !== "containerDirective" || node.name !== "callout") return;

    reportRefusals(file, CALLOUT_CHANNELS, () => {
      compileCallout(file, node);
    });
  });

  checkCalloutMarkup(tree, file);
}

/** The hand-written half. */
function checkCalloutMarkup(tree: Root, file: VFile): void {
  const source = maskCode(tree, file);
  const tags = tagsIn(source);

  /* One definition of "is a callout", shared by every check below: a class
     list containing the bare block name as an exact token. Never a
     substring or a word-boundary match — `\b` happily runs on into a
     consumer's `blocks-callout-note`, which is how a counting rule and a
     per-tag rule end up disagreeing about what they are counting. */
  const callouts = tags.filter((tag) => tag.classes.includes("blocks-callout"));
  if (callouts.length === 0) return;

  for (const part of PARTS) {
    const found = tags.filter((tag) => tag.classes.includes(part.className)).length;
    if (found >= callouts.length) continue;

    const first = callouts[0];
    report(file, pointAt(source, first?.index ?? 0), CALLOUT_CHANNELS, [
      `This file has ${callouts.length} callout${callouts.length === 1 ? "" : "s"} and only ${found} of them ${found === 1 ? "carries" : "carry"} ${part.missing}`,
      "Copy the whole block from docs/components/callout.md rather than trimming an existing one.",
    ]);
  }

  for (const tag of callouts) {
    if (tag.classes.some((name) => VARIANT.test(name))) continue;

    report(file, pointAt(source, tag.index), CALLOUT_CHANNELS, [
      `\`class="${tag.classes.join(" ")}"\` does not say which kind of callout this is.`,
      "Add `blocks-callout--note`, `blocks-callout--warning`, or `blocks-callout--insight` — the modifier is what selects the border weight, and the drawing and the word have to match it.",
      "See docs/components/callout.md for the full copy block.",
    ]);
  }
}

export const remarkLintCalloutChannels = blocksRule(CALLOUT_CHANNELS, checkCalloutChannels);
