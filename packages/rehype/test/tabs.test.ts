import assert from "node:assert/strict";
import test from "node:test";
import { unified } from "unified";

import { rehypeTabs } from "../src/index.ts";
import { assertRefusal, fileFor, messagesOf, parse, serialize } from "./helpers.ts";

function run(html: string, options?: Parameters<typeof rehypeTabs>[0]) {
  const file = fileFor();
  const tree = unified()
    .use(rehypeTabs, options ?? {})
    .runSync(parse(html), file);
  return { html: serialize(tree), file };
}

const fence = (language: string, code: string) =>
  `<pre><code class="language-${language}">${code}</code></pre>`;

test("a run of fences becomes a run of headed sections — not a tablist", () => {
  const { html } = run(fence("ts", "const a = 1") + fence("rs", "let a = 1;"));

  assert.equal(
    html,
    '<blocks-tabs data-blocks-part="tabs" label="Language">' +
      '<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">' +
      '<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">TypeScript</h3>' +
      '<pre><code class="language-ts">const a = 1</code></pre></section>' +
      '<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">' +
      '<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Rust</h3>' +
      '<pre><code class="language-rs">let a = 1;</code></pre></section>' +
      "</blocks-tabs>",
  );

  /* The tablist is built at runtime from those headings (DECISIONS #8). A
     build-time tablist is the one thing this architecture exists to make
     impossible. */
  assert.ok(!html.includes("role="));
  assert.ok(!html.includes("hidden"));
});

test("Shiki's data-language is read too", () => {
  const { html } = run(
    '<pre data-language="python"><code>x = 1</code></pre><pre data-language="go"><code>x := 1</code></pre>',
  );
  assert.ok(html.includes(">Python</h3>"));
  assert.ok(html.includes(">Go</h3>"));
});

test("a run whose fences share a language is left exactly as it was", () => {
  const document = fence("ts", "before") + fence("ts", "after");
  const { html, file } = run(document);

  assert.equal(html, document);
  assert.ok(messagesOf(file)[0]?.startsWith("blocks:tabs:ambiguous-group"));
  assert.equal(file.messages[0]?.fatal, false, "declining to upgrade is not a build failure");
});

test("a three-fence run with a collision does not become a two-tab set out of its tail", () => {
  const document = fence("ts", "a") + fence("ts", "b") + fence("rs", "c");
  assert.equal(run(document).html, document);
});

test("a fence with no language cannot be named, so the run is left alone", () => {
  const document = `<pre><code>plain</code></pre>${fence("ts", "typed")}`;
  const { html, file } = run(document);
  assert.equal(html, document);
  assert.equal(file.messages.length, 1);
});

test("the ambiguity rule can be tightened to a build error, or silenced", () => {
  const document = fence("ts", "a") + fence("ts", "b");
  assertRefusal(() => run(document, { onAmbiguousGroup: "error" }), "blocks:tabs:ambiguous-group");
  assert.equal(run(document, { onAmbiguousGroup: "ignore" }).file.messages.length, 0);
});

test("prose between two fences means they were never one set", () => {
  const document = `${fence("ts", "a")}<p>Then:</p>${fence("rs", "b")}`;
  assert.equal(run(document).html, document);
});

test("a lone fence is a code block", () => {
  const document = fence("ts", "a");
  assert.equal(run(document).html, document);
});

test("the set's name is a string surface, and blank is refused at construction", () => {
  const { html } = run(fence("ts", "a") + fence("rs", "b"), {
    strings: { codeGroupLabel: "Sprache" },
  });
  assert.ok(html.includes('label="Sprache"'));

  assert.throws(
    () => run(fence("ts", "a") + fence("rs", "b"), { strings: { codeGroupLabel: " " } }),
    /codeGroupLabel cannot be blank/,
  );
});

test("the generated heading level is the author's, because the outline is the no-script experience", () => {
  const { html } = run(fence("ts", "a") + fence("rs", "b"), { headingLevel: 4 });
  assert.ok(html.includes('<h4 class="blocks-tabs__heading"'));

  assert.throws(() => run(fence("ts", "a"), { headingLevel: 7 as 6 }), /whole number from 2 to 6/);
});

test("code fences already hardened by rehypeProse are grouped through their wrapper", () => {
  const wrapped = (language: string) =>
    `<blocks-prose-pre class="blocks-prose-pre" data-blocks-part="prose-pre"><pre data-language="${language}" class="blocks-prose-pre__code"><code>x</code></pre></blocks-prose-pre>`;

  const { html } = run(wrapped("ts") + wrapped("rs"));
  assert.ok(html.startsWith("<blocks-tabs"));
  assert.equal(html.match(/blocks-prose-pre"/g)?.length, 2, "the wrappers travel into the panels");
});

test("a marked container becomes a tab set split at its first heading level", () => {
  const { html } = run(
    '<tabs label="Platform"><h3>iOS</h3><p>Steps for iOS.</p><h3>Android</h3><p>Steps for Android.</p></tabs>',
  );

  assert.equal(
    html,
    '<blocks-tabs data-blocks-part="tabs" label="Platform">' +
      '<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">' +
      '<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">iOS</h3><p>Steps for iOS.</p></section>' +
      '<section class="blocks-tabs__panel" data-blocks-part="tabs-panel">' +
      '<h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Android</h3><p>Steps for Android.</p></section>' +
      "</blocks-tabs>",
  );
});

test("an attribute-marked container works the same way, and keeps heading ids", () => {
  const { html } = run(
    '<div data-blocks-tabs label="Platform"><h2 id="ios">iOS</h2><p>a</p><h2 id="android">Android</h2><p>b</p></div>',
  );
  assert.ok(html.includes('<h2 id="ios" class="blocks-tabs__heading"'));
  assert.ok(html.includes('<h2 id="android" class="blocks-tabs__heading"'));
});

test("refuses an unnamed set — the label is the question the tabs answer", () => {
  assertRefusal(
    () => run("<tabs><h3>iOS</h3><p>a</p><h3>Android</h3><p>b</p></tabs>"),
    "blocks:tabs:unlabelled",
    "announces as unnamed",
  );
});

test("refuses a one-tab set", () => {
  assertRefusal(
    () => run('<tabs label="Platform"><h3>iOS</h3><p>a</p></tabs>'),
    "blocks:tabs:one-panel",
    "One tab is not a choice",
  );
});

test("refuses content that belongs to no panel", () => {
  assertRefusal(
    () =>
      run('<tabs label="Platform"><p>Intro</p><h3>iOS</h3><p>a</p><h3>Android</h3><p>b</p></tabs>'),
    "blocks:tabs:content-before-first-panel",
  );
});

test("refuses a panel whose heading is empty", () => {
  assertRefusal(
    () => run('<tabs label="Platform"><h3></h3><p>a</p><h3>Android</h3><p>b</p></tabs>'),
    "blocks:tabs:unnamed-panel",
  );
});

test("refuses a tab set inside a tab set", () => {
  assertRefusal(
    () =>
      run(
        '<tabs label="Outer"><h3>One</h3><tabs label="Inner"><h4>A</h4><p>a</p><h4>B</h4><p>b</p></tabs><h3>Two</h3><p>b</p></tabs>',
      ),
    "blocks:tabs:nested",
    "two roving tab orders",
  );
});

test("is idempotent — a second run does not group panels again", () => {
  const once = run(fence("ts", "a") + fence("rs", "b")).html;
  assert.equal(run(once).html, once);
});

test("codeFences: false leaves fences alone but still converts containers", () => {
  const fences = fence("ts", "a") + fence("rs", "b");
  const { html } = run(
    `${fences}<tabs label="Platform"><h3>A</h3><p>a</p><h3>B</h3><p>b</p></tabs>`,
    {
      codeFences: false,
    },
  );
  assert.ok(html.startsWith(fences));
  assert.ok(html.includes('<blocks-tabs data-blocks-part="tabs" label="Platform">'));
});

test("converting a container keeps the attributes the author wrote on it", () => {
  /*
    An id may already be a fragment target somebody has shared — core's tabs
    behavior takes exactly this position for panel ids ("renaming its target
    would break it silently") — `class` is what the Astro skin's own class
    prop writes, and `dir` belongs to a set whose panels are in another
    script. Only this plugin's authoring attributes are consumed.
  */
  const { html } = run(
    '<div data-blocks-tabs label="Platform" id="install" class="my-tabs" dir="rtl"><h3>iOS</h3><p>a</p><h3>Android</h3><p>b</p></div>',
  );

  assert.ok(
    html.startsWith(
      '<blocks-tabs id="install" class="my-tabs" dir="rtl" data-blocks-part="tabs" label="Platform">',
    ),
    html.slice(0, 140),
  );
  assert.ok(!html.includes("data-blocks-tabs"), "the marker is authoring syntax, not served");
});

test("with class alone the output is byte-identical to <Tabs class label>", () => {
  const { html } = run(
    '<tabs label="Platform" class="my-tabs"><h3>A</h3><p>a</p><h3>B</h3><p>b</p></tabs>',
  );
  assert.ok(
    html.startsWith('<blocks-tabs class="my-tabs" data-blocks-part="tabs" label="Platform">'),
    html.slice(0, 120),
  );
});

test("a container's label is read from data-label too, and is consumed either way", () => {
  const { html } = run(
    '<div data-blocks-tabs data-label=" Platform "><h3>A</h3><p>a</p><h3>B</h3><p>b</p></div>',
  );
  assert.ok(html.startsWith('<blocks-tabs data-blocks-part="tabs" label="Platform">'));
  assert.ok(!html.includes("data-label"));
});
