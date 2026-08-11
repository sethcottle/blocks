/*
  The reading and writing contract every plugin in the package rests on.

  A hast property key is not an attribute name, and the trees these plugins
  receive do not all agree on which one they use: mdast-util-to-hast writes
  `className`, hast-util-from-html writes `className`, and a hand-built plugin
  or an `hProperties` bag writes `class`. Each helper here exists so a pass
  cannot see one spelling and miss the other — the failure the module's own
  header calls "exactly the shape of failure the kit refuses to ship", because
  it does not throw, it does nothing.

  `class` gets its own tests because it is the attribute nearly every
  idempotency check in the package reads: `figure.blocks-figure`,
  `.blocks-prose-table__scroll`, `.blocks-tabs__panel`.
*/

import assert from "node:assert/strict";
import test from "node:test";
import type { Element, Properties } from "hast";
import { toHtml } from "hast-util-to-html";

import {
  addClass,
  classNames,
  collectIds,
  getString,
  hasClass,
  removeProperty,
  setClassNames,
  setProperty,
} from "../src/util/hast.ts";

function el(properties: Properties, tagName = "div"): Element {
  return { type: "element", tagName, properties, children: [] };
}

test("a class list is read under both spellings and in both shapes", () => {
  assert.deepEqual(classNames(el({ className: ["a", "b"] })), ["a", "b"]);
  /* hast's own types declare className as an array; a tree that assigned a
     string is still a real input, which is why the helper reads the VALUE
     rather than trusting the type. The cast is the test saying so. */
  assert.deepEqual(classNames(el({ className: "a b" as unknown as string[] })), ["a", "b"]);
  /* The literal attribute name — a hand-built plugin, an hProperties bag, a
     directive layer. Reading only `className` here is how every class-based
     idempotency check in this package went blind. */
  assert.deepEqual(classNames(el({ class: "a b" })), ["a", "b"]);
  assert.deepEqual(classNames(el({ class: ["a", "b"] })), ["a", "b"]);
  assert.deepEqual(classNames(el({})), []);
});

test("hasClass answers the same for a tree that spells it class", () => {
  assert.equal(hasClass(el({ class: "blocks-figure" }), "blocks-figure"), true);
  assert.equal(hasClass(el({ className: ["blocks-figure"] }), "blocks-figure"), true);
  assert.equal(hasClass(el({ class: "blocks-figure-ish" }), "blocks-figure"), false);
});

test("adding a class to a literal-class element leaves ONE class attribute", () => {
  const node = el({ class: "prose" });
  addClass(node, "blocks-prose-table__table");

  /* Two spellings on one element serialise as two attributes, and the browser
     keeps whichever the serializer wrote first — the ProsePre defect
     (DECISIONS-recorded) reproduced at pipeline level. */
  assert.equal(toHtml(node), '<div class="prose blocks-prose-table__table"></div>');
  assert.equal("class" in node.properties, false);
});

test("adding a class is idempotent and drops empty names", () => {
  const node = el({ className: ["a"] });
  addClass(node, "a", "", "b");
  addClass(node, "b");
  assert.deepEqual(classNames(node), ["a", "b"]);
});

test("setClassNames removes the attribute rather than serialising class=''", () => {
  const node = el({ class: "sr-only" });
  setClassNames(node, []);
  assert.equal(toHtml(node), "<div></div>");
  setClassNames(node, ["kept"]);
  assert.equal(toHtml(node), '<div class="kept"></div>');
});

test("setProperty collapses the two spellings instead of writing both", () => {
  const node = el({ "data-blocks-part": "old", srcset: "/a.png 800w" }, "img");
  setProperty(node, "data-blocks-part", "figure-media");
  setProperty(node, "srcset", "/b.png 800w");

  assert.equal(toHtml(node), '<img data-blocks-part="figure-media" srcset="/b.png 800w">');
});

test("removeProperty removes both spellings", () => {
  const node = el({ "data-zoom": "", dataZoom: "" });
  removeProperty(node, "data-zoom");
  assert.equal(toHtml(node), "<div></div>");
});

test("getString reads a literal spelling and joins list-valued attributes", () => {
  assert.equal(getString(el({ "aria-describedby": "a" }), "aria-describedby"), "a");
  assert.equal(getString(el({ ariaDescribedBy: ["a", "b"] }), "aria-describedby"), "a b");
  assert.equal(getString(el({}), "aria-describedby"), undefined);
});

test("collectIds returns the elements carrying each id, in document order", () => {
  const first = el({ id: "fn-1" }, "li");
  const second = el({ id: "fn-1" }, "span");
  const other = el({ id: "other" }, "p");
  const root = {
    type: "root" as const,
    children: [first, other, second],
  };

  const ids = collectIds(root);
  /* The elements rather than a count: a duplicate has to be reported at a
     collision the author can see, which means the guard needs the node. */
  assert.deepEqual(ids.get("fn-1"), [first, second]);
  assert.deepEqual(ids.get("other"), [other]);
  assert.equal(ids.has(""), false);
});
