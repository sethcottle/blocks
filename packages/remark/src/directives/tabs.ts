/*
  `::::tabs{label="Platform"}` wrapping `:::tab{label="iOS"}` → the tab set's
  served markup: a `<blocks-tabs>` element around a run of headed
  `<section>`s, and nothing else.

  There is no tablist in the output and no `hidden` on anything, which is the
  component's design rather than an economy: the picker is built at runtime
  from the panels' own headings, so `aria-controls`, `aria-labelledby` and
  the ids they point at are generated together in one pass and a tab cannot
  disagree with its panel. With no script — a dropped request, a CSP, an
  extension — the reader gets a run of sections under real headings, in
  source order, all visible. Nothing was hidden, so nothing has to be
  recovered.

  THE COLON COUNT IS A REAL TRAP AND IT FAILS SILENTLY, which is why two of
  the refusals below exist. remark-directive closes a container at the first
  fence of the same length, so this:

      :::tabs{label="Platform"}
      :::tab{label="A"}
      one
      :::
      :::tab{label="B"}
      two
      :::
      :::

  parses as a `tabs` containing ONE panel, a second panel loose in the
  article, and a paragraph whose text is three colons. Measured, not
  supposed. Nothing looks broken in the source, and the built page is a
  one-tab set (which the kit refuses for its own reasons), an orphan headed
  section, and a stray line of punctuation. The outer directive needs MORE
  colons than the panels inside it — `::::tabs` — and both shapes of the
  wreckage are refused below with that fix printed.

  The rule generalises past tabs: colon counts decrease inwards, so a
  callout inside a panel inside a set is five, four, three. Recorded here
  because this is the file whose messages have to teach it.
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
  integerAttribute,
  requiredText,
} from "./attributes.ts";
import { refuseBracketLabel } from "./callout.ts";
import type { BlocksDirective } from "./nodes.ts";

export const TABS_ATTRIBUTES = ["label"] as const;
export const TAB_ATTRIBUTES = ["label", "headingLevel"] as const;

const TABS_RENAMED: Record<string, string> = { title: "label", name: "label", heading: "label" };
/* `level` is the name this attribute used to have, and the one an author who
   learned another kit will still reach for; it is kept as a guided rename so
   the refusal names the canonical attribute rather than saying "unknown". */
const TAB_RENAMED: Record<string, string> = {
  title: "label",
  name: "label",
  level: "headingLevel",
};

/** The one sentence every "this is not a tab set" message ends with. */
const COLON_FIX =
  'Give the outer set more colons than its panels — `::::tabs{label="…"}` around `:::tab{label="…"}` — because a fence of the same length closes the set at the first panel instead of nesting inside it.';

export function readTabs(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes = attributesOf(node),
): { label: string; className: string | undefined; id: string | undefined } {
  assertKnownAttributes(file, node, attributes, TABS_ATTRIBUTES, TABS_RENAMED);

  const label = requiredText(file, node, attributes, "label", [
    "It names the whole set and becomes the tab list's accessible name, so without it a screen reader announces an unnamed group of tabs and the reader has to infer the question from the answers.",
    'Write the QUESTION rather than the answers: `{label="Platform"}` rather than `{label="iOS and Android"}`.',
  ]);

  return { label, className: attributes.class, id: attributes.id };
}

export function readTab(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes = attributesOf(node),
): { label: string; headingLevel: number; className: string | undefined; id: string | undefined } {
  assertKnownAttributes(file, node, attributes, TAB_ATTRIBUTES, TAB_RENAMED);

  const label = requiredText(file, node, attributes, "label", [
    "It is the tab's visible text and, with no script running, the panel's heading — one string with no second place to drift.",
    "The runtime reads it back out of that heading to build the button, so a blank one means no picker is built at all.",
    'Write the fewest words that still distinguish this panel: `{label="iOS"}`.',
  ]);

  const headingLevel = integerAttribute(file, node, attributes, "headingLevel", 2, 6, 3, [
    "It is the level of the heading this panel opens with when the tab strip is not there, so it should be one step below the section the tab set sits in.",
    "A heading that skips a level is a hole in the document outline, and the outline is the whole of the no-script experience.",
  ]);

  return { label, headingLevel, className: attributes.class, id: attributes.id };
}

/**
 * One panel: a `<section>` opening with a real heading.
 *
 * `<section>` rather than `<div>`, because the runtime turns this element
 * into the tabpanel and a tabpanel is a region of content that has a name.
 * Before the script it is a section named by its heading; after it, a
 * tabpanel named by its tab. Neither state has an unnamed container in it.
 */
function compileTab(file: VFile, node: BlocksDirective): RootContent {
  if (node.type !== "containerDirective") {
    blocksError(file, node, [
      "`tab` is a block directive: it holds a panel of content, so it needs three colons and a closing fence.",
      COLON_FIX,
    ]);
  }

  const { label, headingLevel, className, id } = readTab(file, node);
  const body = refuseBracketLabel(file, node, "label");

  const properties: Properties = {
    className: classList(["blocks-tabs__panel"], className),
    dataBlocksPart: "tabs-panel",
  };
  /* Author ids are preserved rather than replaced: the runtime keeps them so
     fragment links people have already shared keep working. */
  if (id !== undefined) properties.id = id;

  return element("section", properties, [
    element(
      `h${headingLevel}`,
      { className: ["blocks-tabs__heading"], dataBlocksPart: "tabs-heading" },
      [text(label)],
    ),
    ...body,
  ]);
}

/** The served markup, byte-for-byte what `<Tabs>` and `<Tab>` render. */
export function compileTabs(file: VFile, node: BlocksDirective): RootContent {
  if (node.type !== "containerDirective") {
    blocksError(file, node, [
      "`tabs` is a block directive: it wraps its panels, so it needs a fence and a closing line.",
      COLON_FIX,
    ]);
  }

  const { label, className, id } = readTabs(file, node);
  const children = refuseBracketLabel(file, node, "label");

  const panels: RootContent[] = [];

  for (const child of children) {
    if (child.type === "containerDirective" && child.name === "tab") {
      panels.push(compileTab(file, child));
      continue;
    }

    if (child.type === "containerDirective" && child.name === "tabs") refuseNestedTabs(file, child);

    blocksError(file, child, [
      "Everything directly inside a tab set has to be a `:::tab`.",
      "Content loose between the panels lands inside `<blocks-tabs>` with no panel around it: it belongs to no tab, so it is shown under every one of them and named by none.",
      "Move it above the set or into a panel.",
      COLON_FIX,
    ]);
  }

  if (panels.length < 2) {
    blocksError(file, node, [
      `This tab set has ${panels.length === 0 ? "no panels" : "a single panel"}.`,
      "One tab is not a choice: the picker would be a single button that cannot be moved off, and with the script blocked it is a heading with a border round it.",
      'Write at least two `:::tab{label="…"}` panels, or fold one block away with `:::disclosure{summary="…"}` instead.',
      panels.length === 1 ? COLON_FIX : "",
    ]);
  }

  /* No kit class on the root: `<Tabs>` renders `class={className}`, so an
     author who passed none gets no class attribute at all. The stylesheet
     selects the element name. */
  const properties: Properties = {};
  const classes = classList([], className);
  if (classes.length > 0) properties.className = classes;
  properties.dataBlocksPart = "tabs";
  /* Data for the runtime, which copies it onto the tab list it builds — not
     an `aria-label`, which would name a wrapper that has no role. */
  properties.label = label;
  if (id !== undefined) properties.id = id;

  return element("blocks-tabs", properties, panels);
}

/**
 * A tab set anywhere inside another tab set.
 *
 * Directly inside is the obvious shape; inside a PANEL is the one that
 * actually gets written, and it is the same defect — two rows of tabs on
 * one screen means two roving tab orders and nothing telling a reader which
 * row the arrow keys are moving in. Checked by the walker rather than by
 * `compileTabs`, because a set only ever sees its own direct children and
 * this fault lives a generation further down.
 */
export function refuseNestedTabs(file: VFile, node: BlocksDirective): never {
  blocksError(file, node, [
    "A tab set is nested inside another tab set.",
    "Two rows of tabs on one screen means two roving tab orders and no way for a reader to tell which row the arrow keys belong to.",
    'Put the inner set after the outer one, or fold the second level away with `:::disclosure{summary="…"}`.',
  ]);
}

/**
 * A `:::tab` that never reached a `compileTabs` call.
 *
 * Reported from the plugin's own walk rather than from inside `compileTabs`,
 * because by the time this fires the panel is a top-level node: on its own
 * it renders a headed section wearing a panel's class that no picker will
 * ever be built for, so it reads as a stray subheading in the middle of an
 * article.
 */
export function refuseOrphanTab(file: VFile, node: BlocksDirective): never {
  blocksError(file, node, [
    "This `:::tab` is not inside a tab set.",
    "On its own it renders a section with a heading and no picker, which reads as a stray subheading rather than as a choice.",
    'Wrap the panels in `::::tabs{label="…"}`.',
    COLON_FIX,
  ]);
}

/**
 * The other half of the same wreckage: the leftover closing fence.
 *
 * When the outer set was written with the same colon count as its panels,
 * the last `:::` has nothing left to close and lands in the document as a
 * paragraph reading `:::`. It is refused rather than left to print, because
 * a line of punctuation in the middle of an article is exactly the kind of
 * thing nobody notices in review.
 */
const STRAY_FENCE = /^:{3,}\s*$/;

export function isStrayFence(value: string): boolean {
  return STRAY_FENCE.test(value.trim());
}

export function refuseStrayFence(file: VFile, node: RootContent): never {
  blocksError(file, node, [
    "This line is a directive fence with nothing to close.",
    "It renders into the article as a line of colons, and it means an earlier block directive closed before you expected it to.",
    COLON_FIX,
  ]);
}
