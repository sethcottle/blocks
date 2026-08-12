import assert from "node:assert/strict";
import test from "node:test";
import { unified } from "unified";

import { rehypeProse } from "../src/index.ts";
import { assertRefusal, fileFor, parse, serialize } from "./helpers.ts";

function run(html: string, options?: Parameters<typeof rehypeProse>[0]) {
  const file = fileFor();
  const tree = unified()
    .use(rehypeProse, options ?? {})
    .runSync(parse(html), file);
  return { html: serialize(tree), file };
}

const HINT = "Scrolls sideways. While it is focused, the arrow keys scroll it.";

/* --------------------------------------------------------------- tables */

test("a captioned table becomes a named, focusable, described scroll region", () => {
  const { html } = run(
    "<table><caption>Response times by region</caption><tbody><tr><td>eu-west</td></tr></tbody></table>",
  );

  assert.equal(
    html,
    '<blocks-prose-table class="blocks-prose-table" data-blocks-part="prose-table">' +
      '<div class="blocks-prose-table__scroll" data-blocks-part="prose-table-scroll" data-blocks-scroller=""' +
      ' role="group" tabindex="0" aria-labelledby="blocks-prose-1-caption" aria-describedby="blocks-prose-1-hint">' +
      '<table class="blocks-prose-table__table" data-blocks-part="prose-table-table">' +
      '<caption id="blocks-prose-1-caption" class="blocks-prose-table__caption" data-blocks-part="prose-table-caption">Response times by region</caption>' +
      "<tbody><tr><td>eu-west</td></tr></tbody></table></div>" +
      `<span id="blocks-prose-1-hint" class="blocks-visually-hidden" data-blocks-part="prose-table-hint" data-blocks-scroll-hint="">${HINT}</span>` +
      "</blocks-prose-table>",
  );
});

test("the served state is the safe superset — the stop ships and the runtime subtracts it", () => {
  const { html } = run("<table><caption>Named</caption></table>");
  /* DECISIONS #16: enhancement that can only subtract cannot leave a reader
     worse off than the document did. */
  assert.ok(html.includes('tabindex="0"'));
  assert.ok(html.includes('role="group"'));
  assert.ok(!/\shidden(=|>|\s)/.test(html), "the hint ships unhidden, like the stop it explains");
});

test("the name is a reference, never a copy", () => {
  const { html } = run("<table><caption>Named</caption></table>");
  assert.ok(!html.includes("aria-label="), "two copies of a name are two things that can disagree");
  assert.equal(html.match(/Named/g)?.length, 1);
});

test("a table can be named for assistive technology only", () => {
  const { html } = run('<table data-blocks-label="Response times"><tbody></tbody></table>');
  assert.ok(
    html.includes(
      '<caption id="blocks-prose-1-caption" class="blocks-prose-table__caption blocks-visually-hidden" data-blocks-part="prose-table-caption">Response times</caption>',
    ),
  );
  assert.ok(!html.includes("data-blocks-label"), "the authoring attribute is consumed, not served");
});

test("refuses an unnamed table", () => {
  assertRefusal(
    () => run("<table><tbody><tr><td>a</td></tr></tbody></table>"),
    "blocks:prose:table-unnamed",
    "learns everything except what it is a table of",
  );
});

test("the unnamed-table rule can be opted out of, knowingly", () => {
  const document = "<table><tbody><tr><td>a</td></tr></tbody></table>";
  assert.equal(run(document, { onUnnamedTable: "skip" }).html, document);
});

test("refuses a table named twice over", () => {
  assertRefusal(
    () => run('<table data-blocks-caption="One" data-blocks-label="Two"></table>'),
    "blocks:prose:table-two-names",
  );
});

test("an author's caption id is kept, because somebody may have linked to it", () => {
  const { html } = run('<table><caption id="mine">Named</caption></table>');
  assert.ok(html.includes('aria-labelledby="mine"'));
  assert.ok(html.includes('<caption id="mine" class="blocks-prose-table__caption"'));
});

/* ----------------------------------------------------------- code blocks */

test("a code fence becomes a named scroll region, with the name outside the pre", () => {
  const { html } = run('<pre><code class="language-rust">let a = 1;</code></pre>');

  assert.equal(
    html,
    '<blocks-prose-pre class="blocks-prose-pre" data-blocks-part="prose-pre">' +
      '<span id="blocks-prose-1-name" class="blocks-visually-hidden" data-blocks-part="prose-pre-name">Rust code</span>' +
      `<span id="blocks-prose-1-hint" class="blocks-visually-hidden" data-blocks-part="prose-pre-hint" data-blocks-scroll-hint="">${HINT}</span>` +
      '<pre class="blocks-prose-pre__code" data-blocks-part="prose-pre-code" data-blocks-scroller="" role="group" tabindex="0"' +
      ' aria-labelledby="blocks-prose-1-name" aria-describedby="blocks-prose-1-hint">' +
      '<code class="language-rust">let a = 1;</code></pre></blocks-prose-pre>',
  );

  /* Inside the <pre>, the name would be content: copied with the code and
     pasted into somebody's terminal. */
  assert.ok(!/<pre[^>]*>\s*<span/.test(html));
});

test("an unmarked fence is named without pretending to know a language", () => {
  const { html } = run("<pre><code>plain</code></pre>");
  assert.ok(html.includes(">Code</span>"));
});

test("an unknown language names itself rather than being dropped", () => {
  const { html } = run('<pre><code class="language-mermaid">graph</code></pre>');
  assert.ok(html.includes(">mermaid code</span>"));
});

test("the language map and the name template are both configurable", () => {
  const { html } = run('<pre data-language="hcl"><code>a</code></pre>', {
    languages: { hcl: "Terraform" },
    strings: { codeName: "code {language}" },
  });
  assert.ok(html.includes(">code Terraform</span>"));
});

test("a description the pipeline wrote is kept, and the hint is appended to it", () => {
  const { html } = run('<pre aria-describedby="lines-note"><code>a</code></pre>');
  assert.ok(html.includes('aria-describedby="lines-note blocks-prose-1-hint"'));
});

test("an incoming aria-labelledby outranks the derived name", () => {
  const { html } = run('<pre aria-labelledby="my-heading"><code>a</code></pre>');
  assert.ok(html.includes('aria-labelledby="my-heading"'));
  assert.ok(!html.includes("prose-pre-name"), "a second name would be a second thing to disagree");
});

test("an incoming aria-label becomes served document text instead", () => {
  const { html } = run('<pre aria-label="The failing response"><code>a</code></pre>');
  assert.ok(html.includes(">The failing response</span>"));
  assert.ok(
    !html.includes("aria-label="),
    "an attribute string is invisible to machine translation",
  );
});

/* ----------------------------------------------------------------- links */

test("nothing is forced: an external link is untouched apart from the part stamp", () => {
  const { html } = run('<p><a href="https://example.org/spec">the spec</a></p>', {
    site: "https://example.com",
  });
  assert.equal(
    html,
    '<p><a href="https://example.org/spec" class="blocks-prose-link" data-blocks-part="prose-link">the spec</a></p>',
  );
});

test("newTab annotates in both channels", () => {
  const { html } = run('<p><a href="https://example.org/spec">the spec</a></p>', {
    site: "https://example.com",
    newTab: true,
  });

  assert.ok(html.includes('target="_blank" rel="noreferrer"'));
  assert.ok(
    html.includes(
      '<span class="blocks-visually-hidden" data-blocks-part="prose-link-new-tab"> (opens in a new tab)</span>',
    ),
  );
  assert.ok(
    html.includes(
      '<svg class="blocks-prose-link__mark" data-blocks-part="prose-link-mark" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',
    ),
  );
});

test("a target the author wrote is annotated whatever the default says", () => {
  const { html } = run('<p><a href="https://example.org/x" target="_blank">x</a></p>', {
    site: "https://example.com",
  });
  assert.ok(html.includes("opens in a new tab"));
  assert.ok(html.includes('rel="noreferrer"'));
});

test("an author's rel is kept and topped up with the security floor", () => {
  const { html } = run('<p><a href="https://example.org/x" rel="me" target="_blank">x</a></p>', {
    site: "https://example.com",
  });
  assert.ok(html.includes('rel="me noopener"'));
});

test("internal links never open a new tab, and a spoofed host is not internal", () => {
  const { html } = run(
    '<p><a href="/about">here</a><a href="https://example.com.evil.test/login">not here</a></p>',
    { site: "https://example.com", newTab: true },
  );

  assert.ok(!/href="\/about"[^>]*target/.test(html), "a link to this site is not a link away");
  assert.ok(
    /href="https:\/\/example\.com\.evil\.test\/login"[^>]*target="_blank"/.test(html),
    "external is decided by parsing the host, never by prefix matching",
  );
});

test("mailto: is external and is never promised a tab", () => {
  const { html } = run('<p><a href="mailto:hi@example.com">mail</a></p>', {
    site: "https://example.com",
    newTab: true,
  });
  assert.ok(!html.includes("target="));
  assert.ok(!html.includes("opens in a new tab"));
});

test("refuses a mark on a link that does not open a new tab", () => {
  assertRefusal(
    () =>
      run('<p><a href="https://example.org/x">x</a></p>', {
        site: "https://example.com",
        mark: true,
      }),
    "blocks:prose:mark-without-new-tab",
    "promise a behaviour the link does not have",
  );
});

test("footnote references and backrefs belong to another component", () => {
  const footnotes =
    '<p><sup><a href="#fn-1" data-footnote-ref>1</a></sup></p>' +
    '<section data-footnotes><ol><li id="fn-1"><a href="#fnref-1" data-footnote-backref>↩</a></li></ol></section>';
  const { html } = run(footnotes, { newTab: true });
  assert.ok(!html.includes("prose-link"));
});

test("links inside a wrapped table are still annotated", () => {
  const { html } = run(
    '<table><caption>Named</caption><tbody><tr><td><a href="https://example.org/a">a</a></td></tr></tbody></table>',
    { site: "https://example.com", newTab: true },
  );
  assert.ok(html.includes("opens in a new tab"), "returning SKIP over a table hides its links");
});

/* --------------------------------------------------------- the whole pass */

test("is idempotent — a second run wraps nothing twice", () => {
  const document =
    '<table><caption>Named</caption></table><pre><code class="language-ts">a</code></pre><p><a href="https://example.org/x">x</a></p>';
  const once = run(document, { site: "https://example.com", newTab: true }).html;
  const twice = run(once, { site: "https://example.com", newTab: true }).html;
  assert.equal(twice, once);
});

test("each pass can be turned off independently", () => {
  const document = '<pre><code>a</code></pre><p><a href="https://example.org/x">x</a></p>';
  const { html } = run(document, { code: false, links: false });
  assert.equal(html, document);
});

test("ids are deterministic per file, so a build diff is a real diff", () => {
  const document = "<table><caption>A</caption></table><table><caption>B</caption></table>";
  assert.equal(run(document).html, run(document).html);
  assert.ok(run(document).html.includes("blocks-prose-2-caption"));
});

/* ------------------------------------------------------- the option guards */

test("a site URL that does not parse is refused at construction", () => {
  /*
    It fails silently in the direction that looks fine: no host means every
    absolute href is external, so with newTab on, every internal link opens a
    new tab and announces it — and nobody notices until a reader asks why the
    site keeps spawning windows. The Astro skin's assertSiteUrl, ported: a
    rule enforced on one of two authoring paths is not a rule.
  */
  for (const site of ["example.com", 42 as unknown as string, { url: "example.com" }]) {
    assert.throws(
      () => run('<p><a href="https://example.com/a">a</a></p>', { site, newTab: true }),
      /rehypeProse: site/,
      `site ${JSON.stringify(site)} should be refused`,
    );
  }
});

test("a parseable site, an empty one, and hosts alone are all legal", () => {
  assert.doesNotThrow(() => run("<p>x</p>", { site: "https://example.com" }));
  assert.doesNotThrow(() => run("<p>x</p>", { site: "" }));
  assert.doesNotThrow(() => run("<p>x</p>", { site: { hosts: ["www.example.com"] } }));
  assert.throws(
    () => run("<p>x</p>", { site: { hosts: [42] as unknown as string[] } }),
    /site\.hosts/,
  );
});

test("a blank string wired into a name or a description is refused at construction", () => {
  /* A required option refuses an omission; nothing refuses an empty string
     arriving from a content collection, and an empty aria-describedby target
     is a promise of an explanation that never comes. */
  for (const key of ["scrollHint", "codeName", "code", "newTab"] as const) {
    assert.throws(
      () => run("<p>x</p>", { strings: { [key]: "" } }),
      new RegExp(`strings\\.${key} cannot be blank`),
      `blank strings.${key} should be refused`,
    );
  }
});

test("refuses a code block whose label attribute is empty", () => {
  /* The table-unnamed rule applied to a code block: the author reached for
     the naming attribute and left it empty, so the served name would be an
     empty span and the region's aria-labelledby a pointer at nothing. */
  assertRefusal(
    () => run('<pre data-blocks-label=" "><code>a</code></pre>'),
    "blocks:prose:pre-unnamed",
    "with nothing in it",
  );
});

test("a whitespace-only aria-label is not a name, so the language still supplies one", () => {
  const { html } = run('<pre aria-label="  "><code class="language-rs">a</code></pre>');
  assert.ok(html.includes(">Rust code</span>"));
  assert.ok(!html.includes('aria-label="'));
});

/* --------------------------------------- the two spellings of an attribute */

test("kit markup a tree spells with a literal class is left alone", () => {
  /*
    The idempotency check reads `class` off the wrapper. Missing the literal
    spelling wrapped an already-wrapped table a SECOND time: two nested
    focusable scroll regions, the outer one role="group" tabindex="0" with no
    aria-labelledby at all — the unnamed focusable group this plugin's own
    table-unnamed rule exists to refuse.
  */
  const file = fileFor();
  const tree = unified()
    .use(rehypeProse, {})
    .runSync(
      {
        type: "root",
        children: [
          {
            type: "element",
            tagName: "blocks-prose-table",
            properties: { class: "blocks-prose-table" },
            children: [
              {
                type: "element",
                tagName: "div",
                properties: {
                  class: "blocks-prose-table__scroll",
                  role: "group",
                  tabindex: "0",
                  "aria-labelledby": "c",
                },
                children: [
                  {
                    type: "element",
                    tagName: "table",
                    properties: { class: "blocks-prose-table__table" },
                    children: [
                      {
                        type: "element",
                        tagName: "caption",
                        properties: { id: "c" },
                        children: [{ type: "text", value: "Sales" }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      file,
    );

  const html = serialize(tree);
  assert.equal(html.match(/blocks-prose-table__scroll/g)?.length, 1, "wrapped twice");
  assert.equal(html.match(/ class=/g)?.length, 3, "a class attribute was serialised twice");
});
