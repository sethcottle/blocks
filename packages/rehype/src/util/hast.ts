/*
  The hast reading and writing this package does, in one place, because two
  spellings of the same attribute is the failure mode a tree-transforming
  package quietly ships.

  A hast property key is not an attribute name. `data-footnote-ref` is
  `dataFootnoteRef` in a tree mdast-util-to-hast built, and `aria-describedby`
  is `ariaDescribedBy` — with a capital B that no naive dash-to-camel
  conversion produces. Trees also arrive from hast-util-from-html (a raw HTML
  string), from rehype-raw, and from hand-built plugins, and those do not all
  agree: a plugin that reads `properties["data-zoom"]` finds nothing in a tree
  that spells it `dataZoom`, and then silently does nothing, which is exactly
  the shape of failure the kit refuses to ship.

  So every read goes through {@link getProperty}, which asks
  property-information for the canonical key AND falls back to the literal
  attribute name, and every write goes through {@link setProperty}, which
  writes the canonical key so hast-util-to-html serialises it correctly
  whatever the consumer's stringifier settings.
*/

import type { Element, ElementContent, Node, Parent, Properties, Root, RootContent } from "hast";
import { find, html } from "property-information";

/** The canonical hast property key for an attribute name. */
export function propertyKey(name: string): string {
  return find(html, name).property;
}

export function isElement(node: unknown, tagName?: string): node is Element {
  if (typeof node !== "object" || node === null) return false;
  const candidate = node as Node;
  if (candidate.type !== "element") return false;
  return tagName === undefined || (candidate as Element).tagName === tagName;
}

export function isParent(node: unknown): node is Parent {
  return typeof node === "object" && node !== null && Array.isArray((node as Parent).children);
}

/** Whether a node is a text node carrying nothing but whitespace. */
export function isWhitespace(node: RootContent | ElementContent | undefined): boolean {
  return node !== undefined && node.type === "text" && node.value.trim() === "";
}

/**
 * A property's value, read under both the canonical key and the literal
 * attribute name.
 */
export function getProperty(node: Element, name: string): Properties[string] {
  const properties = node.properties;
  const canonical = propertyKey(name);
  if (canonical in properties) return properties[canonical];
  if (name in properties) return properties[name];
  return undefined;
}

/** Whether the attribute is present at all — `false` and `undefined` are not. */
export function hasProperty(node: Element, name: string): boolean {
  const value = getProperty(node, name);
  return value !== undefined && value !== null && value !== false;
}

/**
 * A property as a string, or `undefined` when there is nothing to read.
 *
 * Space-separated properties arrive as ARRAYS — hast-util-from-html parses
 * `aria-describedby="a b"` into `["a", "b"]`, and `rel` the same way — so they
 * are joined back with the separator the attribute serialises with. Reading
 * only `typeof value === "string"` is how a pass silently drops a description
 * the pipeline wrote.
 */
export function getString(node: Element, name: string): string | undefined {
  const value = getProperty(node, name);
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(String).join(" ");
  return undefined;
}

export function setProperty(node: Element, name: string, value: Properties[string]): void {
  const canonical = propertyKey(name);
  /* Remove the literal spelling too, or a tree that arrived with the dashed
     key would serialise the attribute twice — the ProsePre defect
     (DECISIONS-recorded: browsers keep whichever the serializer wrote
     first) reproduced at the pipeline level. */
  if (name !== canonical && name in node.properties) delete node.properties[name];
  node.properties[canonical] = value;
}

export function removeProperty(node: Element, name: string): void {
  const canonical = propertyKey(name);
  delete node.properties[canonical];
  if (name !== canonical) delete node.properties[name];
}

/**
 * The class list, whatever shape it arrived in — and under whichever of the
 * two spellings wrote it.
 *
 * `class` is the one attribute this package reads on nearly every idempotency
 * check (`figure.blocks-figure`, `.blocks-prose-table__scroll`,
 * `.blocks-tabs__panel`), so it is the one where the module header's rule
 * matters most: the read goes through {@link getProperty}, which asks
 * property-information for the canonical key (`className`) and then falls
 * back to the literal attribute name. A hand-built plugin, an `hProperties`
 * bag, or a directive layer that spells it `class` is a real input, and a
 * check that only looked at `className` would find nothing there and silently
 * do the work a second time.
 *
 * Read as `unknown` on purpose as well: hast's own types declare `className`
 * as an array, but a tree that assigned a string is also a real input, and a
 * helper that trusts the type over the value is how a class goes missing.
 */
export function classNames(node: Element): string[] {
  const value: unknown = getProperty(node, "class");
  if (Array.isArray(value)) return value.map((entry) => String(entry));
  if (typeof value === "string") return value.split(/\s+/).filter(Boolean);
  if (typeof value === "number") return [String(value)];
  return [];
}

export function hasClass(node: Element, name: string): boolean {
  return classNames(node).includes(name);
}

/**
 * Adds classes, writing through {@link setProperty} so a tree that arrived
 * with a literal `class` ends up with ONE class attribute rather than two —
 * the same duplicate-attribute hazard the setter's own comment records.
 */
export function addClass(node: Element, ...names: string[]): void {
  const list = classNames(node);
  for (const name of names) if (name !== "" && !list.includes(name)) list.push(name);
  setProperty(node, "class", list);
}

/** Sets the class list wholesale, removing the attribute when nothing is
    left rather than serialising `class=""`. */
export function setClassNames(node: Element, names: string[]): void {
  if (names.length === 0) removeProperty(node, "class");
  else setProperty(node, "class", names);
}

/** Concatenated text of a subtree, the way an accessible name is built. */
export function textOf(node: RootContent | Root | ElementContent): string {
  if (node.type === "text") return node.value;
  if (!isParent(node)) return "";
  let out = "";
  for (const child of node.children) out += textOf(child as RootContent);
  return out;
}

/** Element children only, in order. */
export function elementChildren(node: Parent): Element[] {
  return node.children.filter((child): child is Element => child.type === "element");
}

/**
 * Every element in a tree, in document order, without a visitor callback —
 * used where the pass needs the whole set before it changes anything (id
 * collection, run detection).
 */
export function allElements(tree: Root | Element): Element[] {
  const out: Element[] = [];
  const walk = (node: Root | Element): void => {
    for (const child of node.children) {
      if (child.type === "element") {
        out.push(child);
        walk(child);
      }
    }
  };
  walk(tree);
  return out;
}

/**
 * Every `id` in the tree, mapped to the ELEMENTS that carry it, for
 * reference-resolution guards.
 *
 * The elements rather than a count, because a duplicate id has to be reported
 * at a collision the author can see. A count tells a guard that something is
 * wrong and leaves it to report the error at whatever node it happened to be
 * holding, which prints a line number pointing away from the defect
 * (conventions §8: the message names the file and prints the fix — a caret on
 * an unrelated line is the part an author acts on first).
 */
export function collectIds(tree: Root | Element): Map<string, Element[]> {
  const ids = new Map<string, Element[]>();
  for (const element of allElements(tree)) {
    const id = getString(element, "id");
    if (id === undefined || id === "") continue;
    const carriers = ids.get(id);
    if (carriers === undefined) ids.set(id, [element]);
    else carriers.push(element);
  }
  return ids;
}

/**
 * Builds an element with its properties in a DECLARED ORDER.
 *
 * hast-util-to-html serialises properties in object insertion order, and the
 * kit's Astro skins emit their attributes in a fixed order, so building the
 * bag in the same order is what makes "the plugin emits the component's
 * markup" checkable by string comparison rather than by inspection.
 * `undefined` entries are dropped rather than serialised.
 */
export function element(
  tagName: string,
  properties: Record<string, Properties[string]>,
  children: ElementContent[] = [],
): Element {
  const bag: Properties = {};
  for (const [name, value] of Object.entries(properties)) {
    if (value === undefined || value === null || value === false) continue;
    bag[propertyKey(name)] = value;
  }
  return { type: "element", tagName, properties: bag, children };
}

/** A `<span class="…">text</span>`, the kit's one naming primitive. */
export function hiddenSpan(
  className: string,
  text: string,
  properties: Record<string, Properties[string]> = {},
): Element {
  return element("span", { className: [className], ...properties }, [
    { type: "text", value: text },
  ]);
}

/**
 * Replaces a child of a parent, in place.
 *
 * Returns the index it landed at so a caller can keep walking without
 * re-scanning — and `-1` when the node is no longer where it was, which is
 * how a pass that has already been re-entered notices.
 */
export function replaceChild(
  parent: Parent,
  node: RootContent | ElementContent,
  replacement: RootContent | ElementContent,
): number {
  const index = parent.children.indexOf(node as never);
  if (index === -1) return -1;
  parent.children[index] = replacement as never;
  return index;
}
