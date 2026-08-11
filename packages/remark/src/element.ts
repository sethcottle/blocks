/*
  The one way this package puts an element into a markdown tree.

  A remark plugin cannot emit HTML directly: it edits mdast, and something
  downstream (mdast-util-to-hast, via remark-rehype or Astro's own pipeline)
  turns that into hast and then into bytes. mdast-util-to-hast reads three
  fields off any node's `data` — `hName`, `hProperties`, `hChildren` — and
  that is the whole contract this file wraps.

  WHY A CUSTOM NODE TYPE rather than dressing up a `paragraph`. The obvious
  shortcut is to reuse an existing mdast type as a carrier and override its
  tag name, which works: mdast-util-to-hast applies `hName` after the
  handler runs, so a `paragraph` with `hName: "div"` serialises as a `<div>`.
  It also leaves a tree in which a `<div>` claims to be a paragraph and a
  `<span>` claims to be emphasis, which every later plugin in the consumer's
  chain reads at face value — a smart-quotes or typographic plugin visiting
  `paragraph` would be walking into the kit's own scaffolding. `blocksElement`
  is a type nothing else in the ecosystem matches, and mdast-util-to-hast's
  documented fallback for a node it has no handler for is an element built
  from exactly those three fields. Verified against mdast-util-to-hast 13.

  THE EMITTED BYTES ARE THE CONTRACT. Every element built here has to match
  what `registry/src/astro/<name>/*.astro` serves, character for character
  where it matters: same tag, same classes, same `data-blocks-part`, same
  text nodes — including the ones that look like whitespace and are not
  (see the space in callout.ts and outcome.ts). A directive that emits
  markup the shipped behaviour and the shipped guards do not recognise is a
  broken directive, so the tests compare rendered HTML against the copy
  blocks in docs/components/*.md rather than against this file's intent.
*/

import type { ElementContent, Properties } from "hast";
import type { Data, PhrasingContent, RootContent } from "mdast";
/* Pulls in mdast-util-to-hast's augmentation of mdast's `Data` (hName,
   hProperties, hChildren) rather than restating it here, so the fields this
   package writes are typed by the module that reads them. */
import type {} from "mdast-util-to-hast";
import type { Parent } from "unist";

/** A node whose only job is to become one hast element. */
export interface BlocksElement extends Parent {
  type: "blocksElement";
  children: RootContent[];
  data: Data;
}

declare module "mdast" {
  interface RootContentMap {
    blocksElement: BlocksElement;
  }

  /* Both maps, because the same node type is used for the callout's body
     `<div>` and for the outcome's inline `<span>`s. mdast's own JSX nodes
     (mdast-util-mdx-jsx) register in both for the same reason. */
  interface BlockContentMap {
    blocksElement: BlocksElement;
  }

  interface PhrasingContentMap {
    blocksElement: BlocksElement;
  }
}

/**
 * One element: a tag name, its properties, and mdast children that are
 * rendered by the pipeline as usual.
 *
 * Property names are hast property names, not attribute names —
 * `className` becomes `class`, `dataBlocksPart` becomes `data-blocks-part`,
 * and an unknown name (`label` on `<blocks-tabs>`) is emitted verbatim.
 * They serialise in insertion order, so the order they are written here is
 * the order they appear in the HTML.
 */
export function element(
  tagName: string,
  properties: Properties,
  children: RootContent[] = [],
): BlocksElement {
  return {
    type: "blocksElement",
    data: { hName: tagName, hProperties: properties },
    children,
  };
}

/**
 * One element whose children are hast, not markdown.
 *
 * Used for exactly one thing: the callout's inlined SVG, whose `<path>` is
 * drawing data rather than content and must never be handed to the
 * markdown renderer.
 */
export function rawElement(
  tagName: string,
  properties: Properties,
  children: ElementContent[],
): BlocksElement {
  return {
    type: "blocksElement",
    data: { hName: tagName, hProperties: properties, hChildren: children },
    children: [],
  };
}

/** A plain text node, for the punctuation the kit's markup writes itself. */
export function text(value: string): PhrasingContent {
  return { type: "text", value };
}

/**
 * The class list for a component root: the kit's own classes first, then
 * whatever the author added, in the order Astro's `class:list` emits them.
 * Blank entries and duplicates are dropped rather than serialised.
 */
export function classList(own: string[], extra: string | undefined): string[] {
  const added = (extra ?? "").split(/\s+/).filter(Boolean);
  const out: string[] = [];

  for (const name of [...own, ...added]) {
    if (!out.includes(name)) out.push(name);
  }

  return out;
}
