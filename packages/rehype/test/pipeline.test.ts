/*
  The five plugins in the order the README documents, over one document that
  exercises all of them — and then the same pipeline run over its own output.

  The second run is the load-bearing assertion. Every plugin is idempotent on
  its own (each has its own test for that), but idempotency does not compose
  automatically: rehypeTabs moves code blocks inside panels that rehypeProse
  then wraps, rehypeLightbox stamps figures rehypeFigure built, and rehypeProse
  annotates links that rehypeFootnotePreview deliberately left alone. If any
  pass could not recognise another's output, running twice would show it —
  as a figure inside a figure, a second hidden name, or a second tab set.
*/

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { unified } from "unified";

import {
  rehypeFigure,
  rehypeFootnotePreview,
  rehypeLightbox,
  rehypeProse,
  rehypeTabs,
} from "../src/index.ts";
import { clearImageSizeCache } from "../src/util/image-size.ts";
import { fileFor, parse, serialize } from "./helpers.ts";

const cwd = mkdtempSync(join(tmpdir(), "blocks-rehype-pipeline-"));
mkdirSync(join(cwd, "public", "img"), { recursive: true });

const png = Buffer.alloc(24);
Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
png.writeUInt32BE(13, 8);
png.write("IHDR", 12, "latin1");
png.writeUInt32BE(1600, 16);
png.writeUInt32BE(900, 20);
writeFileSync(join(cwd, "public/img/hero.png"), png);

after(() => {
  rmSync(cwd, { recursive: true, force: true });
  clearImageSizeCache();
});

const DOCUMENT = [
  '<p>Intro with a <a href="https://example.org/spec">link</a>.',
  '<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup></p>',
  '<p><img src="/img/hero.png" alt="The onboarding screen" title="Step three." data-zoom></p>',
  '<pre><code class="language-ts">const a = 1</code></pre>',
  '<pre><code class="language-rs">let a = 1;</code></pre>',
  "<table><caption>Timings</caption><tbody><tr><td>eu-west</td></tr></tbody></table>",
  '<section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label">Footnotes</h2>',
  '<ol><li id="user-content-fn-1"><p>The note.</p></li></ol></section>',
].join("");

function pipeline(html: string): string {
  const file = fileFor("src/content/posts/post.md", cwd);
  const tree = unified()
    .use(rehypeFootnotePreview)
    .use(rehypeTabs)
    .use(rehypeFigure, { cwd })
    .use(rehypeLightbox)
    .use(rehypeProse, { site: "https://example.com", newTab: true })
    .runSync(parse(html), file);
  return serialize(tree);
}

const OUTPUT = pipeline(DOCUMENT);

test("the footnote reference is named in the served HTML", () => {
  assert.ok(
    OUTPUT.includes(
      '<span class="blocks-visually-hidden" data-blocks-part="footnote-preview-ref-label">Footnote </span>1</a>',
    ),
  );
});

test("the image is a figure, captioned from its title, marked zoomable", () => {
  assert.ok(
    OUTPUT.includes(
      '<figure class="blocks-figure" data-blocks-part="figure" data-zoom=""><img class="blocks-figure__media" data-blocks-part="figure-media" src="/img/hero.png" alt="The onboarding screen" width="1600" height="900" loading="lazy" decoding="async"><figcaption class="blocks-figure__caption" data-blocks-part="figure-caption">Step three.</figcaption></figure>',
    ),
  );
});

test("the two fences are a run of headed sections, each hardened inside its panel", () => {
  assert.ok(
    OUTPUT.includes(
      '<blocks-tabs data-blocks-part="tabs" label="Language"><section class="blocks-tabs__panel" data-blocks-part="tabs-panel"><h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">TypeScript</h3><blocks-prose-pre class="blocks-prose-pre" data-blocks-part="prose-pre">',
    ),
  );
  assert.equal(OUTPUT.match(/<blocks-prose-pre /g)?.length, 2);
});

test("the table is a named scroll region and the lightbox runtime element is last", () => {
  assert.ok(OUTPUT.includes('<blocks-prose-table class="blocks-prose-table"'));
  assert.ok(OUTPUT.endsWith('<blocks-lightbox data-blocks-part="lightbox"></blocks-lightbox>'));
});

test("the prose link is annotated and the footnote link is not", () => {
  assert.ok(OUTPUT.includes('href="https://example.org/spec" class="blocks-prose-link"'));
  assert.ok(!/data-footnote-ref[^>]*prose-link/.test(OUTPUT));
});

test("nothing is hidden anywhere in the served document", () => {
  /* conventions §1: nothing may be hidden that only a script can reveal. */
  assert.ok(!/\shidden(=|>|\s)/.test(OUTPUT));
  assert.ok(!OUTPUT.includes('role="tablist"'));
  assert.ok(!OUTPUT.includes('role="tab"'));
});

test("running the whole pipeline over its own output changes nothing", () => {
  assert.equal(pipeline(OUTPUT), OUTPUT);
});

/* --------------------------------------------------------------- the order */

test("rehypeProse before rehypeFigure produces the same document", () => {
  /*
    The package header, the README and the doc all claim "no order is broken".
    This is the pair that used to break it: prose's link annotation adds
    children to an image's anchor, and rehypeFigure counted them as siblings —
    so the image stopped being standalone and BOTH the figure upgrade and the
    intrinsic-dimensions refusal were silently skipped.
  */
  const linked =
    '<p><a href="https://other.test/full"><img src="/img/hero.png" alt="The onboarding screen"></a></p>';

  const documented = unified()
    .use(rehypeFigure, { cwd })
    .use(rehypeProse, { site: "https://example.com", newTab: true })
    .runSync(parse(linked), fileFor("src/content/posts/post.md", cwd));

  const reversed = unified()
    .use(rehypeProse, { site: "https://example.com", newTab: true })
    .use(rehypeFigure, { cwd })
    .runSync(parse(linked), fileFor("src/content/posts/post.md", cwd));

  assert.equal(serialize(reversed), serialize(documented));
  assert.ok(serialize(reversed).startsWith('<figure class="blocks-figure"'));
  assert.ok(serialize(reversed).includes("(opens in a new tab)"));
});

test("the CLS refusal is reached in either order", () => {
  /* A remote image with no dimensions is the exact case rule 2 exists to
     refuse, and it must not become reachable-or-not depending on `.use()`
     order. */
  const remote =
    '<p><a href="https://other.test/full"><img src="https://cdn.test/a.png" alt="A"></a></p>';

  for (const reversed of [false, true]) {
    const processor = unified();
    if (reversed) {
      processor.use(rehypeProse, { site: "https://example.com", newTab: true }).use(rehypeFigure, {
        cwd,
      });
    } else {
      processor
        .use(rehypeFigure, { cwd })
        .use(rehypeProse, { site: "https://example.com", newTab: true });
    }

    assert.throws(
      () => processor.runSync(parse(remote), fileFor("src/content/posts/post.md", cwd)),
      (error: unknown) =>
        (error as { ruleId?: string }).ruleId === "blocks:figure:dimensions-required",
      `order ${reversed ? "prose,figure" : "figure,prose"} must still refuse`,
    );
  }
});
