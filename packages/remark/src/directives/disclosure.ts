/*
  `:::disclosure{summary="The full nginx config"}` → the disclosure's served
  markup: a native `<details>`, its `<summary>`, and the body wrapper.

  Nothing here is an enhancement of anything. `<details>`/`<summary>` is the
  only widget in HTML that is already the whole widget — keyboard, role,
  `aria-expanded`, and find-in-page reveal of closed content all come from
  the browser — so this directive's entire job is to emit three elements in
  the right shape and refuse the one thing that breaks it: a summary with
  nothing in it, which renders a control whose accessible name the browser
  invents in its own language ("Details", on a page that is not about
  details).

  The body wrapper is not cosmetic and is not optional. The summary carries
  its own padding so the row a pointer lands on — and the row the focus ring
  is drawn around — is the full width of the box rather than the width of
  the words, which means the content's padding cannot also live on the
  `<details>` and lives on the wrapper instead.
*/

import type { Properties } from "hast";
import type { RootContent } from "mdast";
import type { VFile } from "vfile";

import { classList, element, text } from "../element.ts";
import { blocksError } from "../message.ts";
import {
  type Attributes,
  assertKnownAttributes,
  attributesOf,
  booleanAttribute,
  requiredText,
} from "./attributes.ts";
import { refuseBracketLabel } from "./callout.ts";
import type { BlocksDirective } from "./nodes.ts";

export const DISCLOSURE_ATTRIBUTES = ["summary", "open"] as const;

const RENAMED: Record<string, string> = {
  title: "summary",
  label: "summary",
  heading: "summary",
};

/** Reads and refuses the attribute half; shared with the lint rule. */
export function readDisclosure(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes = attributesOf(node),
): { summary: string; open: boolean; className: string | undefined; id: string | undefined } {
  assertKnownAttributes(file, node, attributes, DISCLOSURE_ATTRIBUTES, RENAMED);

  const summary = requiredText(file, node, attributes, "summary", [
    "It is the visible line AND the control's accessible name, so without it the browser supplies a label in its own language.",
    'Write what is inside rather than what the control does: `{summary="The full nginx config"}` rather than `{summary="Show more"}` — a page of "Show more" is a page whose controls list is useless.',
  ]);

  return {
    summary,
    open: booleanAttribute(file, node, attributes, "open"),
    className: attributes.class,
    id: attributes.id,
  };
}

/** The served markup, byte-for-byte what `<Disclosure>` renders. */
export function compileDisclosure(file: VFile, node: BlocksDirective): RootContent {
  if (node.type !== "containerDirective") {
    blocksError(file, node, [
      "`disclosure` is a block directive: it folds content away, so it needs three colons and a closing fence.",
      'Write `:::disclosure{summary="…"}`, the content, then `:::` on its own line.',
    ]);
  }

  const { summary, open, className, id } = readDisclosure(file, node);
  const body = refuseBracketLabel(file, node, "summary");

  if (body.length === 0) {
    blocksError(file, node, [
      "This disclosure folds nothing away.",
      "With no content it renders a control that opens onto an empty box — a bold line a reader can press twice for nothing.",
      "Put the content between the opening `:::disclosure{…}` line and the closing `:::`.",
    ]);
  }

  /* `open` is the platform's own attribute, so the open-by-default variant
     is not a variant at all: it is the same element in its other state, and
     the browser keeps `aria-expanded` in step from there. */
  const properties: Properties = {
    className: classList(["blocks-disclosure"], className),
    dataBlocksPart: "disclosure-root",
  };
  if (id !== undefined) properties.id = id;
  if (open) properties.open = true;

  return element("details", properties, [
    element(
      "summary",
      { className: ["blocks-disclosure__summary"], dataBlocksPart: "disclosure-summary" },
      [text(summary)],
    ),
    element(
      "div",
      { className: ["blocks-disclosure__body"], dataBlocksPart: "disclosure-body" },
      body,
    ),
  ]);
}
