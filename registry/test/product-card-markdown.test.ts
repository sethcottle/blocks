/*
  THE MARKDOWN PATH'S DISCLOSURE CONTRACT.

  `<ProductCard>` prints no disclosure (DECISIONS 27); it names where the
  sentence lives and something else carries it. A hand-written card in a plain
  `.md` file has no props, no enclosing component and no context API, so
  `assertProductCardMarkup` is the only thing between that path and a paid link
  that says nothing — and it keeps the stricter contract for exactly that
  reason (DECISIONS 32).

  These cases exist because the shelf-coverage rule is index arithmetic over a
  string, which is the kind of code that looks right and leaks. The first
  version bounded a shelf by the next shelf ROOT rather than by its closing
  tag, so a standalone card sitting after a disclosed shelf inherited that
  shelf's sentence — a paid link disclosed by a sentence in a different
  component. Caught by writing that case and expecting a refusal, which is why
  the leak cases below matter more than the passing ones.
*/

import assert from "node:assert/strict";
import { test } from "node:test";
import { assertProductCardMarkup } from "../src/astro/product-card/guards.ts";

const SHELF_SENTENCE =
  '<p class="blocks-product-shelf__disclosure" data-blocks-part="product-shelf-disclosure">Paid links: if you buy through them, we earn a commission.</p>';

function card({ attrs = "", own = false }: { attrs?: string; own?: boolean } = {}): string {
  const sentence = own
    ? '<p class="blocks-product-card__disclosure" data-blocks-part="product-card-disclosure" id="d1">Paid link: if you buy through it, we earn a commission.</p>'
    : "";
  const describedBy = own ? ' aria-describedby="d1"' : "";
  return `<article class="blocks-product-card" data-blocks-part="product-card" data-blocks-relationship="affiliate" data-blocks-linked ${attrs}>
<div class="blocks-product-card__body" data-blocks-part="product-card-body">${sentence}
<h3 class="blocks-product-card__name" data-blocks-part="product-card-name"><a class="blocks-product-card__link" data-blocks-part="product-card-link" href="https://example.com" rel="sponsored"${describedBy}>Thing <span class="blocks-product-card__host" data-blocks-part="product-card-host">example.com</span></a></h3>
</div></article>`;
}

const shelf = (inner: string): string =>
  `<blocks-product-shelf class="blocks-product-shelf" data-blocks-part="product-shelf">${inner}</blocks-product-shelf>`;

const CLAIMS_SHELF = 'data-blocks-disclosed-by="shelf"';
const accepts = (source: string) => assertProductCardMarkup(source, "probe.md");
const refuses = (source: string) =>
  assert.throws(() => assertProductCardMarkup(source, "probe.md"));

test("a card carrying its own sentence is accepted", () => {
  accepts(card({ own: true }));
});

test("a shelf sentence BELOW its cards covers them — the default placement", () => {
  accepts(shelf(card({ attrs: CLAIMS_SHELF }) + card({ attrs: CLAIMS_SHELF }) + SHELF_SENTENCE));
});

test("a shelf sentence ABOVE its cards covers them too", () => {
  accepts(shelf(SHELF_SENTENCE + card({ attrs: CLAIMS_SHELF })));
});

test("claiming shelf coverage from a shelf that prints nothing is refused", () => {
  refuses(shelf(card({ attrs: CLAIMS_SHELF })));
});

test("claiming shelf coverage with no shelf at all is refused", () => {
  refuses(card({ attrs: CLAIMS_SHELF }));
});

test("a marked card claiming nothing and printing nothing is refused", () => {
  refuses(card());
});

/* The two leak cases. Both passed the first implementation. */

test("a card AFTER a closed shelf does not inherit that shelf's sentence", () => {
  refuses(shelf(card({ attrs: CLAIMS_SHELF }) + SHELF_SENTENCE) + card({ attrs: CLAIMS_SHELF }));
});

test("a card in an undisclosed shelf does not inherit an earlier shelf's sentence", () => {
  refuses(
    shelf(card({ attrs: CLAIMS_SHELF }) + SHELF_SENTENCE) + shelf(card({ attrs: CLAIMS_SHELF })),
  );
});
