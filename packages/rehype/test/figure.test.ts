import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { unified } from "unified";

import { rehypeFigure } from "../src/index.ts";
import { clearImageSizeCache } from "../src/util/image-size.ts";
import { assertRefusal, fileFor, parse, serialize } from "./helpers.ts";

/* A project shaped like every static site generator's: `public/` is what a
   root-relative src resolves under. */
const cwd = mkdtempSync(join(tmpdir(), "blocks-rehype-figure-"));
mkdirSync(join(cwd, "public", "img"), { recursive: true });

function png(path: string, width: number, height: number): void {
  const header = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header, 0);
  header.writeUInt32BE(13, 8);
  header.write("IHDR", 12, "latin1");
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  writeFileSync(join(cwd, path), header);
}

png("public/img/hero.png", 1600, 900);

after(() => {
  rmSync(cwd, { recursive: true, force: true });
  clearImageSizeCache();
});

function run(html: string, options?: Parameters<typeof rehypeFigure>[0]) {
  const file = fileFor("src/content/posts/post.md", cwd);
  const tree = unified()
    .use(rehypeFigure, { cwd, ...options })
    .runSync(parse(html), file);
  return { html: serialize(tree), file };
}

const IMAGE = '<p><img src="/img/hero.png" alt="The onboarding screen"></p>';

test("a markdown image on its own line becomes the figure component's markup", () => {
  const { html } = run(IMAGE);

  assert.equal(
    html,
    '<figure class="blocks-figure" data-blocks-part="figure">' +
      '<img class="blocks-figure__media" data-blocks-part="figure-media" src="/img/hero.png"' +
      ' alt="The onboarding screen" width="1600" height="900" loading="lazy" decoding="async">' +
      "</figure>",
  );
});

test("the intrinsic size is measured from the file, which is why markdown images are legal at all", () => {
  const { html } = run(IMAGE);
  /* The figure component requires width and height as props precisely
     because a build cannot know them; a pipeline can look at the file. */
  assert.ok(html.includes('width="1600" height="900"'));
});

test("a title becomes the caption, and stops being a tooltip", () => {
  const { html } = run('<p><img src="/img/hero.png" alt="Screen" title="Step three of five."></p>');

  assert.ok(
    html.includes(
      '<figcaption class="blocks-figure__caption" data-blocks-part="figure-caption">Step three of five.</figcaption>',
    ),
  );
  assert.ok(
    !html.includes("title="),
    "a caption that is also a tooltip is a promise a pointer-less reader cannot collect",
  );
});

test("caption: off leaves the title alone", () => {
  const { html } = run('<p><img src="/img/hero.png" alt="Screen" title="Just a tooltip."></p>', {
    caption: "off",
  });
  assert.ok(html.includes('title="Just a tooltip."'));
  assert.ok(!html.includes("figcaption"));
});

test("refuses an image with no alt text", () => {
  assertRefusal(
    () => run('<p><img src="/img/hero.png"></p>'),
    "blocks:figure:alt-required",
    "worse than silence",
  );
});

test('refuses alt="" without the decorative claim, because they look identical in a diff', () => {
  assertRefusal(() => run('<p><img src="/img/hero.png" alt=""></p>'), "blocks:figure:alt-required");
});

test("an explicitly decorative image builds, and is removed from the accessibility tree", () => {
  const { html } = run('<p><img src="/img/hero.png" alt="" role="presentation"></p>');
  assert.ok(html.includes('alt="" role="presentation"'));
});

test("refuses decorative + alt, and decorative + caption", () => {
  assertRefusal(
    () => run('<p><img src="/img/hero.png" alt="Something" role="presentation"></p>'),
    "blocks:figure:decorative-with-alt",
  );
  assertRefusal(
    () => run('<p><img src="/img/hero.png" alt="" role="presentation" title="A caption"></p>'),
    "blocks:figure:decorative-with-caption",
  );
});

test("never fetches a remote image, and says so when it refuses one", () => {
  assertRefusal(
    () => run('<p><img src="https://cdn.test/hero.png" alt="Remote"></p>'),
    "blocks:figure:dimensions-required",
    "never fetch one at build time",
  );
});

test("a remote image with explicit dimensions is fine", () => {
  const { html } = run(
    '<p><img src="https://cdn.test/hero.png" alt="Remote" width="800" height="600"></p>',
  );
  assert.ok(html.includes('src="https://cdn.test/hero.png" alt="Remote" width="800" height="600"'));
});

test("a missing local file names the paths it looked at", () => {
  assertRefusal(
    () => run('<p><img src="/img/nope.png" alt="Missing"></p>'),
    "blocks:figure:dimensions-required",
    "public/img/nope.png",
  );
});

test("refuses width-descriptor srcset with no sizes", () => {
  assertRefusal(
    () =>
      run(
        '<p><img src="/img/hero.png" alt="Screen" srcset="/img/hero.png 1600w, /img/small.png 800w"></p>',
      ),
    "blocks:figure:srcset-without-sizes",
    "100vw",
  );
});

test("an image inside a sentence keeps its markup and still owes alt text", () => {
  const inline = '<p>Text <img src="/img/hero.png" alt="A badge"> more text.</p>';
  assert.equal(run(inline).html, inline);

  assertRefusal(
    () => run('<p>Text <img src="/img/hero.png"> more.</p>'),
    "blocks:figure:alt-required",
  );

  /* inlineImages: "ignore" skips the check too — which is what it means. */
  const unchecked = '<p>Text <img src="/img/hero.png"> more.</p>';
  assert.equal(run(unchecked, { inlineImages: "ignore" }).html, unchecked);
});

test("a linked image keeps the author's link, inside the figure", () => {
  const { html } = run('<p><a href="/full"><img src="/img/hero.png" alt="Screen"></a></p>');
  assert.ok(
    html.startsWith('<figure class="blocks-figure" data-blocks-part="figure"><a href="/full">'),
  );
  assert.ok(html.includes('class="blocks-figure__media"'));
});

test("the width tier and the frame are validated, never passed through", () => {
  const { html } = run('<p><img src="/img/hero.png" alt="Screen" data-blocks-size="wide"></p>');
  assert.ok(html.startsWith('<figure class="blocks-figure is-wide"'));
  assert.ok(!html.includes("data-blocks-size"), "authoring attributes are consumed, not served");

  assertRefusal(
    () => run('<p><img src="/img/hero.png" alt="Screen" data-blocks-size="huge"></p>'),
    "blocks:figure:size",
  );
});

test("priority images load eagerly at high priority", () => {
  const { html } = run('<p><img src="/img/hero.png" alt="Screen" data-blocks-priority></p>');
  assert.ok(html.includes('loading="eager" fetchpriority="high"'));
  assert.ok(!html.includes("decoding"));
});

test("is idempotent — a second run does not build a figure inside a figure", () => {
  const once = run(IMAGE).html;
  const twice = run(once).html;
  assert.equal(twice, once);
});

test("leaves a document with no images exactly as it was", () => {
  const plain = "<p>Words only.</p>";
  assert.equal(run(plain).html, plain);
});

/* --------------------------------------- the two spellings of an attribute */

test("a figure a tree spells with a literal class is still recognised as ours", () => {
  /*
    The idempotency check reads `class`, and a hand-built plugin or an
    hProperties bag writes the literal name. Missing it produced a figure
    inside a figure, silently.
  */
  const file = fileFor("src/content/posts/post.md", cwd);
  const tree = unified()
    .use(rehypeFigure, { cwd })
    .runSync(
      {
        type: "root",
        children: [
          {
            type: "element",
            tagName: "figure",
            properties: { class: "blocks-figure" },
            children: [
              {
                type: "element",
                tagName: "p",
                properties: {},
                children: [
                  {
                    type: "element",
                    tagName: "img",
                    properties: { src: "/img/hero.png", alt: "A", width: 1600, height: 900 },
                    children: [],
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
  assert.equal(html.match(/<figure/g)?.length, 1, "a figure was built inside a figure");
});

test("a carried-over attribute lands under one spelling, not two", () => {
  /*
    `media` is built through element(), which normalises `srcset` to `srcSet`,
    so a raw copy of an incoming literal `srcset` would sit BESIDE it and the
    attribute would serialise twice — the ProsePre defect (DECISIONS-recorded:
    browsers keep whichever the serializer wrote first) at pipeline level.
  */
  const file = fileFor("src/content/posts/post.md", cwd);
  const tree = unified()
    .use(rehypeFigure, { cwd })
    .runSync(
      {
        type: "root",
        children: [
          {
            type: "element",
            tagName: "p",
            properties: {},
            children: [
              {
                type: "element",
                tagName: "img",
                properties: {
                  src: "/img/hero.png",
                  alt: "A",
                  width: 1600,
                  height: 900,
                  srcset: "/img/hero-800.png 800w",
                  sizes: "46rem",
                  fetchpriority: "high",
                },
                children: [],
              },
            ],
          },
        ],
      },
      file,
    );

  const html = serialize(tree);
  assert.equal(html.match(/srcset=/g)?.length, 1, "srcset serialised twice");
  assert.equal(html.match(/fetchpriority=/g)?.length, 1, "fetchpriority serialised twice");
  assert.ok(html.includes('srcset="/img/hero-800.png 800w"'));
});

/* ------------------------------------------------- kit-authored siblings */

test("a link another kit pass has annotated is still a standalone image", () => {
  /*
    rehypeProse appends a hidden new-tab note and an aria-hidden glyph INSIDE
    the anchor. Counted as siblings, the image stopped being standalone — so
    the figure upgrade and the intrinsic-dimensions refusal were both skipped
    when rehypeProse ran first, which is a remote image with no box shipping
    with no message.
  */
  const annotated =
    '<p><a href="https://other.test/full" class="blocks-prose-link" data-blocks-part="prose-link" target="_blank" rel="noreferrer">' +
    '<img src="/img/hero.png" alt="A">' +
    '<span class="blocks-visually-hidden" data-blocks-part="prose-link-new-tab"> (opens in a new tab)</span>' +
    '<svg class="blocks-prose-link__mark" data-blocks-part="prose-link-mark" aria-hidden="true"></svg>' +
    "</a></p>";

  const { html } = run(annotated);

  assert.ok(html.startsWith('<figure class="blocks-figure" data-blocks-part="figure">'));
  assert.ok(html.includes('data-blocks-part="figure-media"'));
  assert.ok(html.includes('width="1600" height="900"'));
  /* Both halves of the warning survive the upgrade: the anchor's children are
     replaced in place, never wholesale. */
  assert.ok(html.includes("(opens in a new tab)"));
  assert.ok(html.includes('data-blocks-part="prose-link-mark"'));
});

test("the dimensions refusal is reached through an annotated link too", () => {
  const annotated =
    '<p><a href="https://other.test/full" data-blocks-part="prose-link">' +
    '<img src="https://cdn.test/a.png" alt="A">' +
    '<span data-blocks-part="prose-link-new-tab"> (opens in a new tab)</span>' +
    "</a></p>";

  assertRefusal(() => run(annotated), "blocks:figure:dimensions-required");
});
