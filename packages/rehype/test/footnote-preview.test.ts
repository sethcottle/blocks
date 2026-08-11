import assert from "node:assert/strict";
import test from "node:test";
import { unified } from "unified";

import { type FootnotePreviewStrings, rehypeFootnotePreview } from "../src/index.ts";
import { assertRefusal, fileFor, messagesOf, parse, serialize } from "./helpers.ts";

/*
  The fixture is remark-gfm's own output, byte for byte, as documented in
  docs/components/footnote-preview.md — this is the DOM contract the shipped
  behavior binds to, so the plugin is tested against it rather than against a
  convenient approximation.
*/
const GFM = [
  "<p>A claim.",
  '<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup></p>',
  '<section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label">Footnotes</h2>',
  '<ol><li id="user-content-fn-1"><p>The note. ',
  '<a href="#user-content-fnref-1" data-footnote-backref class="data-footnote-backref" aria-label="Back to reference 1">↩</a>',
  "</p></li></ol></section>",
].join("");

function run(html: string, options?: Parameters<typeof rehypeFootnotePreview>[0]) {
  const file = fileFor();
  const tree = unified()
    .use(rehypeFootnotePreview, options ?? {})
    .runSync(parse(html), file);
  return { html: serialize(tree), file };
}

test("names every reference with visually hidden document text", () => {
  const { html } = run(GFM);

  assert.match(
    html,
    /<a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref="" data-blocks-part="footnote-preview-ref" data-blocks-footnote-marker="1" data-blocks-ready="true"><span class="blocks-visually-hidden" data-blocks-part="footnote-preview-ref-label">Footnote <\/span>1<\/a>/,
  );
});

test("drops the generated aria-describedby with the rename", () => {
  const { html } = run(GFM);
  assert.ok(
    !html.includes("aria-describedby"),
    "the description would announce 'Footnote 1, Footnotes'",
  );
});

test("stamps the theming parts on the notes section", () => {
  const { html } = run(GFM);
  assert.ok(
    html.includes(
      '<section data-footnotes="" class="footnotes" data-blocks-part="footnote-preview-notes" data-blocks-ready="true">',
    ),
  );
  assert.ok(html.includes('data-blocks-part="footnote-preview-label"'));
  assert.ok(html.includes('data-blocks-part="footnote-preview-list"'));
  assert.ok(html.includes('data-blocks-part="footnote-preview-note"'));
  assert.ok(html.includes('data-blocks-part="footnote-preview-backref"'));
});

test("is idempotent — a second run does not name the reference twice", () => {
  const once = run(GFM).html;
  const twice = run(once).html;
  assert.equal(twice, once);
  assert.equal(twice.match(/Footnote /g)?.length, 1);
});

test("the ready mark is what stops the runtime doing the work again", () => {
  const { html } = run(GFM);
  /* @blocks-md/core/behaviors/footnote-preview skips any reference carrying
     this attribute; without it the runtime would prepend a second hidden
     span and the reference would announce "Footnote Footnote 1". */
  assert.ok(
    html.includes(
      'data-footnote-ref="" data-blocks-part="footnote-preview-ref" data-blocks-footnote-marker="1" data-blocks-ready="true"',
    ),
  );
});

test("strings are translatable, and word order is the translator's", () => {
  const { html } = run(GFM, {
    strings: { referencePrefix: "", referenceSuffix: " Fußnote" },
  });
  assert.ok(
    html.includes(
      '>1<span class="blocks-visually-hidden" data-blocks-part="footnote-preview-ref-label"> Fußnote</span></a>',
    ),
  );
});

test("an explicit undefined string does not clobber a default", () => {
  /* The shape conditional object building produces naturally, and the reason
     the kit merges strings field by field (DECISIONS #11). The double
     assertion is how the shape is expressed at all under
     exactOptionalPropertyTypes — which is also why the runtime check has to
     exist: a JavaScript consumer is not stopped by the type. */
  const strings = { referencePrefix: undefined } as unknown as Partial<FootnotePreviewStrings>;
  const { html } = run(GFM, { strings });
  assert.ok(html.includes(">Footnote </span>1</a>"));
});

test("refuses a reference whose note is not in the document", () => {
  const broken = '<p><sup><a href="#user-content-fn-9" data-footnote-ref>9</a></sup></p>';
  assertRefusal(() => run(broken), "blocks:footnote-preview:orphan-reference", "jumps nowhere");
});

test("an excerpt can downgrade the orphan rule to a warning", () => {
  const broken = '<p><sup><a href="#user-content-fn-9" data-footnote-ref>9</a></sup></p>';
  const { html, file } = run(broken, { onOrphanReference: "warn" });
  assert.ok(html.includes("data-blocks-ready"));
  assert.deepEqual(
    messagesOf(file).map((message) => message.split(":").slice(0, 3).join(":")),
    ["blocks:footnote-preview:orphan-reference"],
  );
  assert.equal(file.messages[0]?.fatal, false);
});

test("refuses two footnotes claiming one id", () => {
  const collision = [
    '<p><sup><a href="#user-content-fn-1" data-footnote-ref>1</a></sup></p>',
    '<section data-footnotes><ol><li id="user-content-fn-1">a</li></ol></section>',
    '<ol><li id="user-content-fn-1">a hand-written copy</li></ol>',
  ].join("");
  assertRefusal(() => run(collision), "blocks:footnote-preview:duplicate-id", "appears 2 times");
});

test("refuses a reference with no text to name", () => {
  const empty = '<p><sup><a href="#x" data-footnote-ref></a></sup></p><p id="x">note</p>';
  assertRefusal(() => run(empty), "blocks:footnote-preview:empty-reference");
});

test("unhideHeading removes the class that can hide the generated heading", () => {
  const { html } = run(GFM, { unhideHeading: true });
  assert.ok(
    html.includes(
      '<h2 id="footnote-label" data-blocks-part="footnote-preview-label">Footnotes</h2>',
    ),
  );
  assert.ok(!html.includes("sr-only"));
});

test("does nothing to a document with no footnotes", () => {
  const plain = "<p>Nothing to see.</p>";
  assert.equal(run(plain).html, plain);
});

test("a duplicate id is reported at the collision, not at the first reference", () => {
  /*
    The line number is the part an author acts on first, so it has to point at
    the element that arrived second — the one to move — rather than at
    whatever node the guard happened to be holding.
  */
  const document = [
    "<p>one</p>",
    '<p>see <a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref>1</a></p>',
    "<p>three</p>",
    '<section data-footnotes><ol><li id="user-content-fn-1">note</li></ol></section>',
    '<p><span id="user-content-fn-1">a hand-written copy</span></p>',
  ].join("\n");

  try {
    run(document);
    assert.fail("expected a refusal");
  } catch (error) {
    const message = error as { ruleId?: string; line?: number };
    assert.equal(message.ruleId, "blocks:footnote-preview:duplicate-id");
    assert.equal(message.line, 5, "the caret must land on the second carrier of the id");
  }
});

test("blanking both halves of the reference name is refused at construction", () => {
  /*
    The pass does not merely fail to add a name in that configuration: it
    still strips the pipeline's aria-describedby and claims data-blocks-ready,
    which is the coupling that tells the runtime the reference is already
    named. The result is strictly worse than not running the plugin.
  */
  assert.throws(
    () => run(GFM, { strings: { referencePrefix: "", referenceSuffix: "" } }),
    /cannot both be blank/,
  );
  assert.throws(
    () => run(GFM, { strings: { referencePrefix: " ", referenceSuffix: "" } }),
    /cannot both be blank/,
  );
  /* One side blank is legal — English postfixes nothing. */
  assert.doesNotThrow(() => run(GFM, { strings: { referenceSuffix: "" } }));
  assert.doesNotThrow(() =>
    run(GFM, { strings: { referencePrefix: "", referenceSuffix: " -jegyzet" } }),
  );
});
