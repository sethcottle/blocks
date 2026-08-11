import assert from "node:assert/strict";
import test from "node:test";
import { unified } from "unified";

import { rehypeLightbox } from "../src/index.ts";
import { assertRefusal, fileFor, parse, serialize } from "./helpers.ts";

const FIGURE = (attrs = "", alt = 'alt="The onboarding screen"') =>
  `<figure class="blocks-figure" data-blocks-part="figure"><img class="blocks-figure__media" data-blocks-part="figure-media" src="/img/hero.png" ${alt} width="1600" height="900" loading="lazy" decoding="async"${attrs ? ` ${attrs}` : ""}></figure>`;

function run(html: string, options?: Parameters<typeof rehypeLightbox>[0]) {
  const file = fileFor();
  const tree = unified()
    .use(rehypeLightbox, options ?? {})
    .runSync(parse(html), file);
  return { html: serialize(tree), file };
}

test("stamps data-zoom on a marked figure, and lifts the mark off the image", () => {
  const { html } = run(FIGURE("data-zoom"));

  assert.ok(
    html.startsWith('<figure class="blocks-figure" data-blocks-part="figure" data-zoom="">'),
  );
  assert.ok(
    !/<img[^>]*data-zoom/.test(html),
    "the mark belongs on the figure, where the runtime looks",
  );
});

test("a custom marker is authoring syntax and never reaches the served HTML", () => {
  const { html } = run(FIGURE("data-blocks-zoom"), { marker: "data-blocks-zoom" });
  assert.ok(html.includes('data-blocks-part="figure" data-zoom=""'));
  assert.ok(!html.includes("data-blocks-zoom"));
});

test("an unmarked figure is left alone", () => {
  const { html } = run(FIGURE());
  assert.ok(!html.includes("data-zoom"));
  assert.ok(!html.includes("blocks-lightbox"));
});

test("serves NO lightbox UI — only the mark and the runtime element", () => {
  const { html } = run(FIGURE("data-zoom"));
  /* Serving a trigger to be wired up later is the shape conventions §1.2
     forbids: a control whose name predates its behaviour. */
  assert.ok(!html.includes("<button"));
  assert.ok(!html.includes("<dialog"));
  assert.equal(
    html.endsWith('<blocks-lightbox data-blocks-part="lightbox"></blocks-lightbox>'),
    true,
  );
});

test("refuses zoom on an image with no alt — no alt, no zoom", () => {
  assertRefusal(
    () => run(FIGURE("data-zoom", 'alt="" role="presentation"')),
    "blocks:lightbox:no-alt-no-zoom",
    "an action with no object",
  );
});

test('figures: "all" skips a decorative image instead of refusing the build', () => {
  const document = FIGURE("", 'alt="" role="presentation"') + FIGURE();
  const { html } = run(document, { figures: "all" });

  assert.equal(html.match(/data-zoom/g)?.length, 1, "only the named image is zoomable");
  assert.ok(html.includes("<blocks-lightbox"));
});

test("a predicate decides per figure, and is refused the same way as a mark", () => {
  const { html } = run(FIGURE(), { figures: (_figure, image) => image !== null });
  assert.ok(html.includes('data-zoom=""'));

  assertRefusal(
    () => run(FIGURE("", 'alt="" role="presentation"'), { figures: () => true }),
    "blocks:lightbox:no-alt-no-zoom",
  );
});

test("the runtime element is appended once, and only when something was stamped", () => {
  const two = run(FIGURE("data-zoom") + FIGURE("data-zoom")).html;
  assert.equal(two.match(/<blocks-lightbox/g)?.length, 1);

  const none = run(FIGURE()).html;
  assert.ok(!none.includes("blocks-lightbox"));
});

test("runtime options ride the element, with defaults omitted rather than restated", () => {
  const { html } = run(FIGURE("data-zoom"), {
    runtime: { wheel: "scroll", fit: "contain", step: 2, strings: { enlarge: "Vergrößern" } },
  });

  assert.ok(
    html.includes(
      '<blocks-lightbox data-blocks-part="lightbox" wheel="scroll" step="2" strings="{&#x22;enlarge&#x22;:&#x22;Vergrößern&#x22;}"></blocks-lightbox>',
    ),
    html,
  );
});

test("runtime bounds are the runtime's own, so a passing value is never re-defaulted", () => {
  assertRefusal(() => run(FIGURE("data-zoom"), { runtime: { step: 1 } }), "blocks:lightbox:step");
  assertRefusal(
    () => run(FIGURE("data-zoom"), { runtime: { maxScale: 64 } }),
    "blocks:lightbox:max-scale",
  );
  assertRefusal(
    () => run(FIGURE("data-zoom"), { runtime: { fit: "cover" as "contain" } }),
    "blocks:lightbox:fit",
  );
});

test("is idempotent — a second run adds no second mark and no second element", () => {
  const once = run(FIGURE("data-zoom")).html;
  const twice = run(once).html;
  assert.equal(twice, once);
});

test("runtimeElement: false leaves the page to render it", () => {
  const { html } = run(FIGURE("data-zoom"), { runtimeElement: false });
  assert.ok(html.includes('data-zoom=""'));
  assert.ok(!html.includes("blocks-lightbox"));
});

test("a figure a tree spells with a literal class is found", () => {
  /*
    The whole plugin hangs off one class check. A tree that spells it `class`
    — a hand-built plugin, an hProperties bag — made every call a silent
    no-op: no mark, no runtime element, no message.
  */
  const file = fileFor();
  const tree = unified()
    .use(rehypeLightbox, { figures: "all" })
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
                tagName: "img",
                properties: { src: "/img/hero.png", alt: "The onboarding screen" },
                children: [],
              },
            ],
          },
        ],
      },
      file,
    );

  const html = serialize(tree);
  assert.ok(html.includes('data-zoom=""'), "the figure was never recognised");
  assert.ok(html.includes('<blocks-lightbox data-blocks-part="lightbox">'));
});
