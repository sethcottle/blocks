---
name: product-card
title: Product card
description: A single product recommendation inside an article. A card declaring an affiliate/sponsored/gifted relationship must name where its disclosure lives — the enclosing shelf, or the description in your own words — and refuses to build otherwise. The name is one link inside one heading; the whole card is the hit area. No truncated text, no network calls. Zero JavaScript.
category: content
a11y_summary: The accessible name is one link inside one heading — the product and its destination host and nothing else — while the whole card is the hit area, so a link rotor meets a phrase rather than a paragraph; a declared relationship must name where its disclosure lives (shelf or description) or the build fails, because the card prints no sentence of its own; prices and availability are consumer-supplied strings the kit never fetches.
---

## Install

```bash
npx shadcn@latest add @blocks/product-card
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/product-card/` into your project
(conventionally `src/components/blocks/product-card/`) — `ProductCard.astro`,
`product-card.css`, and `guards.ts` travel together. The component paints
inside `@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the card is static content and ships zero
JavaScript. (The [product shelf](./product-shelf.md) that holds a row of them
does have one.)

## Usage

Astro (or MDX with the component available):

```astro
---
import ProductCard from '@/components/blocks/product-card/ProductCard.astro';
---

<ProductCard
  layout="inline"
  heading="Anker 737 Power Bank"
  url="https://example.com/anker-737-power-bank"
  reason="Paid link: if you buy through it, we earn a commission. 24,000 mAh with a 140W USB-C port, which is enough to charge a laptop at full speed on a train."
  relationship="affiliate"
  disclosedBy="description"
  price="£129"
  priceAsOf="4 August 2026"
  availability="In stock"
  image="/images/anker-737.jpg"
/>
```

**The card prints no disclosure of its own.** It did until DECISIONS 27 —
first in the card, above the picture — and a row of them read as a stack of
legal banners with products underneath rather than a shelf of recommendations.
So the sentence now lives in one of two places, and `disclosedBy` says which:
`"description"`, meaning you have written the connection into `reason`, as
above; or `"shelf"`, meaning the enclosing row prints one sentence for all of
it.

**What is refused is silence.** `relationship` without `disclosedBy` does not
build. There is no default sentence to fall back on any more, which makes the
rule stronger rather than weaker: an author has to make the statement rather
than inherit wording they may never have read.

**One sentence for a whole row**, which is what most shelves want:

```astro
<ProductShelf heading="Power" disclosure>
  <ProductCard as="li" headingLevel={3} heading="Anker 737 Power Bank"
    url="https://example.com/anker-737" relationship="affiliate" disclosedBy="shelf" />
  <ProductCard as="li" headingLevel={3} heading="Nitecore NB10000 Gen 3"
    url="https://example.com/nb10000" relationship="affiliate" disclosedBy="shelf" />
</ProductShelf>
```

Cards on a shelf are list items (`as="li"`). Drop `disclosure` from the shelf
while its cards still point at it and the build fails — see
[Where the disclosure lives](#where-the-disclosure-lives).

**No relationship, nothing to disclose.** Omitting `relationship` is the only
way to get a card with no disclosure anywhere, and it is a claim in itself —
that nothing was paid, placed, or given:

```astro
<ProductCard heading="Uni-ball Signo DX 0.38" url="https://example.com/signo-dx" />
```

**A product you cannot link to** renders the same card with no anchor — no
dead `href`, no empty tab stop:

```astro
<ProductCard
  heading="Field Notes Steno Pad"
  reason="Gifted: the maker sent this one. Bought the first two in person; there is no online seller worth pointing at."
  relationship="gifted"
  disclosedBy="description"
/>
```

`relationship="affiliate"` on a card with no `url` is a build error — an
affiliate relationship is a fact about a link, and there is no link for it to
be a fact about. `"sponsored"` and `"gifted"` are facts about the arrangement,
so they are legitimate on a card that goes nowhere.

### Plain markdown

Pipelines with no components available hand-write the markup and call
`assertProductCardMarkup(entry.body, file)` from the content loader.

**The two paths diverge on exactly one point.** A `.md` file has no
`disclosedBy` to set, no `<ProductShelf>` to check the claim against, and no
props for anything to read — so on that path the pre-DECISIONS-27 contract
still stands and the guard still enforces it: a card that declares a
relationship prints its own sentence, first, reachable by everyone, and
pointed at by the link. Everything else is the markup the component emits,
element for element.

```html
<article class="blocks-product-card" data-blocks-part="product-card"
         data-blocks-layout="stacked" data-blocks-relationship="affiliate"
         data-blocks-linked data-blocks-whole-card>
  <div class="blocks-product-card__body" data-blocks-part="product-card-body">
    <p class="blocks-product-card__disclosure" data-blocks-part="product-card-disclosure" id="card-1-disclosure">Paid link: if you buy through it, we earn a commission.</p>
    <div class="blocks-product-card__plate" data-blocks-part="product-card-plate">
      <img class="blocks-product-card__image" data-blocks-part="product-card-image" src="/images/anker-737.jpg" alt="" loading="lazy" decoding="async">
    </div>
    <div class="blocks-product-card__text" data-blocks-part="product-card-text">
      <h3 class="blocks-product-card__name" data-blocks-part="product-card-name">
        <a class="blocks-product-card__link" data-blocks-part="product-card-link"
           href="https://example.com/anker-737-power-bank" rel="sponsored"
           aria-describedby="card-1-disclosure">
          <span class="blocks-product-card__title" data-blocks-part="product-card-title">Anker 737 Power Bank</span> <span class="blocks-product-card__host" data-blocks-part="product-card-host">example.com</span>
        </a>
      </h3>
      <p class="blocks-product-card__reason" data-blocks-part="product-card-reason">24,000 mAh with a 140W USB-C port.</p>
      <div class="blocks-product-card__facts" data-blocks-part="product-card-facts">
        <p class="blocks-product-card__price" data-blocks-part="product-card-price">£129 <span class="blocks-product-card__price-note" data-blocks-part="product-card-price-note">Price checked 4 August 2026.</span></p>
      </div>
    </div>
  </div>
</article>
```

A card with **no** relationship is that block minus the parts that exist
because it is marked: the disclosure `<p>`, `data-blocks-relationship` on the
root, and `rel="sponsored"` and `aria-describedby` on the link. Keep the id
and the `aria-describedby` together — the guard refuses a link that does not
point at the disclosure above it, because a reader who arrived by Tab or
through a link rotor skipped everything before it.

Two things to know before choosing this path. The stylesheet has no rule for
`.blocks-product-card__disclosure`: it went with the element the component
stopped rendering, so the sentence inherits your page's paragraph styles
rather than the card's. And `data-blocks-whole-card` is what stretches the
link's hit area over the card, so it belongs on the root of any card that
carries a link — the component stamps it whenever `wholeCard` is on and there
is a `url`.

The single space between the title span and the host span is load bearing:
they are separate boxes, so nothing moves, but without it the flat accessible
name is "Anker 737 Power Bankexample.com". A box boundary is a line break to
most assistive technology and is not guaranteed to be a word boundary to any
of it.

## The disclosure

**This is what the component is for.** A card marked `affiliate`, `sponsored`
or `gifted` that names no home for its disclosure **does not build**. The
sentence itself is prose only a person can write; what a build can refuse is
the silence around it, and it does.

### What the disclosure has to do

Three things, and only the first is what most implementations ship:

1. **Exist, and say what the connection is.** Not "#ad", not "sp", not
   "collab", not "thanks Anker" — the FTC's own influencer guidance names
   abbreviations, one-word tags and thank-yous as the shapes ordinary readers
   do not understand, and a disclosure that is not understood is not a
   disclosure. Those shapes are refused on the hand-written markdown path,
   which is the only path where a sentence passes through a guard at all; on
   the component path the sentence is your prose, in a shelf's `disclosure` or
   a card's `reason`, and nothing can read prose and tell what it discloses.
2. **Be unavoidable, and beside what it covers.** The 2023 revision of the
   FTC's Endorsement Guides defines "clear and conspicuous" as *difficult to
   miss and easily understandable by ordinary consumers*, and for interactive
   electronic media it says the disclosure should be **unavoidable**. The
   agency's own worked example for affiliate links is about simultaneity: the
   reader can see the disclosure and the link at the same time. One line
   touching the row, or the opening words of the card's own description, are
   both that — in reading order, at reading size, adjacent to the links they
   cover. A footer, a separate disclosure page and anything behind a "more"
   toggle are not.
3. **Reach every reader.** Real document text in the flow: never
   `aria-label`, never `.blocks-visually-hidden`, never `aria-hidden`, never
   `[hidden]`, never a tooltip. A disclosure only screen reader users get is
   not a disclosure, and neither is one only sighted readers get — the same
   rule, in both directions, that [link-list](./link-list.md) applies to the
   destination host.

### Where the disclosure lives

`disclosedBy` is required whenever `relationship` is set, and there are two
values because there are two honest places for the sentence to be.

**`"shelf"`** — the enclosing `<ProductShelf>` prints one sentence for the
whole row, once, touching it:

```mdx
<ProductShelf heading="Bags" disclosure>
  <ProductCard … relationship="affiliate" disclosedBy="shelf" />
  <ProductCard … relationship="affiliate" disclosedBy="shelf" />
</ProductShelf>
```

Six cards used to print that sentence six times, which is not six times the
diligence: it is the noise that stops a disclosure being read, and it dropped
every disclosed card's picture three lines below its neighbours' besides
(DECISIONS 25 and 27).

**`"description"`** — you have written the connection into `reason`, in your
own words, where it is the first thing a reader meets under the product's
name. Right for a single card in the middle of an article, and for the one
card in a row whose arrangement differs from the rest: a gift among affiliate
links needs its own sentence, and the shelf's does not cover it.

**Both values are typed claims**, in the sense `<Video>`'s `silent` is
(DECISIONS 12): deliberate, unverifiable from the component, and a real defect
when false. One half of `"shelf"` is checkable and is checked — the shelf
scans its own rendered members and refuses to build when one points at a
disclosure the row does not print, so dropping `disclosure` from the shelf
fails rather than quietly un-discloses two links. The halves nothing can see
are a lone card claiming shelf coverage with no shelf anywhere (Astro has no
context API, and the card's guard runs before any shelf has seen it), and
whether the sentence in a `reason` discloses anything at all.

#### On the hand-written markdown path

A card written by hand in a plain `.md` file has no props, no enclosing
component and no context API, so `disclosedBy` is not a thing you can pass —
and `assertProductCardMarkup` is the only thing between that path and a paid
link that says nothing. It therefore keeps the stricter, pre-DECISIONS-27
contract: a marked card carries its own `<p class="blocks-product-card__disclosure">`,
before the link, reachable, and pointed at by `aria-describedby`. That element
is styled by the kit even though `<ProductCard>` never emits it.

**A hand-written shelf can carry the sentence once**, exactly as the component
one does, by writing the same attribute the component stamps:

```html
<blocks-product-shelf class="blocks-product-shelf" data-blocks-part="product-shelf">
  <article class="blocks-product-card" data-blocks-relationship="affiliate"
           data-blocks-disclosed-by="shelf"> … </article>
  <article class="blocks-product-card" data-blocks-relationship="affiliate"
           data-blocks-disclosed-by="shelf"> … </article>
  <p class="blocks-product-shelf__disclosure" data-blocks-part="product-shelf-disclosure">Paid links: if you buy through them, we earn a commission.</p>
</blocks-product-shelf>
```

**Here the claim is verified rather than typed** — the one place in this
component where that is true. The guard holds the whole document as a single
string, so it checks that the shelf the card sits in really does print a
sentence, and refuses the claim when it does not. The sentence may sit either
side of the cards, since `disclosurePlacement` defaults to below. A card
outside the shelf does not inherit its coverage.

**This component gives you the shape, not legal advice.** The build can see
that a marked card names a home for its disclosure, and that the home it names
prints something. It cannot see whether the sentence is true, whether it is
the right sentence for your jurisdiction, or whether an arrangement you never
typed into a prop needs one. Nothing here is a compliance guarantee. Rules
also differ by country — the UK CAP Code and the EU's UCPD both cover the same
ground with different wording — so the wording is yours, not text the kit
insists on.

The reasoning above is drawn from:

- [16 CFR Part 255 — Guides Concerning Use of Endorsements and Testimonials in Advertising](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-255)
  (the 2023 revision; §255.0 defines "clear and conspicuous" and states that
  in an interactive electronic medium the disclosure should be unavoidable)
- [FTC's Endorsement Guides: What People Are Asking](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking)
  (the affiliate-link worked example: the reader should be able to see the
  disclosure and the link at the same time)

### The machine-readable half

`relationship="affiliate"` and `relationship="sponsored"` also emit
`rel="sponsored"` on the link — the declaration the HTML link types make to
search engines, derived from the same prop as the obligation to disclose at
all, so a crawler and a reader are told the same thing. `gifted` does not: the
product was free, the link was not paid for.

### What the kit will not do

No component here fetches a price, checks stock, calls an analytics endpoint,
loads a third-party script, or knows what a cart is. `price`, `priceAsOf`, and
`availability` are strings you typed. That is why `price` requires
`priceAsOf`: a number the kit cannot refresh is a claim about a moment, so the
card prints the moment.

## Props

| name | type | default | description |
|---|---|---|---|
| `heading` | `string` | — | **Required.** The product's name: the card's heading, and the link's accessible name. |
| `url` | `string` | — | Where the card goes. Omit entirely for a product you cannot link to — the card renders identically with no anchor. |
| `reason` | `string` | — | One sentence on why it is here. Rendered in full; there is no clamp. |
| `relationship` | `"affiliate" \| "sponsored" \| "gifted"` | — | The material connection. Setting it requires `disclosedBy`. `affiliate` on a card with no `url` is a build error: it is a fact about a link, and there is no link. |
| `disclosedBy` | `"shelf" \| "description"` | — | **Required whenever `relationship` is set**, and a build error to omit. `"shelf"` says the enclosing `<ProductShelf disclosure>` prints one sentence for the row; `"description"` says you have written the connection into `reason` yourself. The card prints no sentence of its own — see [Where the disclosure lives](#where-the-disclosure-lives). |
| `wholeCard` | `boolean` | `true` | Stretches the link's hit area over the whole card. The accessible name is unaffected: the anchor still wraps the title alone and only its `::after` grows. Set `false` where the card's text should be selectable with a mouse — an overlay intercepts pointer events, which is the honest cost. |
| `host` | `"show" \| "off"` | `"show"` | `"show"` renders the destination host inside the link, where it joins the accessible name. `"off"` renders it for nobody. There is no third mode. |
| `newTab` | `boolean` | `false` | Opens the link in a new tab (WCAG G200: off by default). When on, the link announces it and carries `rel="noopener noreferrer"`. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6 \| "none"` | `3` | The heading element the name is rendered as. `"none"` renders a `<p>` and contributes nothing to the outline. |
| `layout` | `"stacked" \| "inline"` | `"stacked"` | Picture above the words, or beside them. |
| `image` | `string` | — | The product photograph. Omit and the card draws its own monogram — no `<img>` is emitted at all. |
| `imageAlt` | `string` | `""` | Alternative text. Empty is the right default: the name is already text beside it, so the picture is decoration unless it says something the words do not. |
| `imageWidth` / `imageHeight` | `number` | — | Intrinsic size, both or neither. Optional — the plate is a fixed shape, so layout cannot shift either way. |
| `mark` | `string` | derived from `heading` | Overrides the monogram drawn when there is no image. |
| `price` | `string` | — | What it costs, as your string. Requires `priceAsOf`. |
| `priceAsOf` | `string` | — | The day you checked the price, as your string in your locale. |
| `availability` | `string` | — | Availability, as your string ("In stock", "Backordered until March"). |
| `strings` | `Partial<ProductCardStrings>` | English defaults | Every word the component contributes. See below. |
| `as` | `"li" \| "article"` | `"article"` | Renders the card as a list item, for a shelf or any other list. |
| `class` | `string` | — | Added to the root element. |

### Strings

Zero-JS component, so the surface lives in `guards.ts` beside the guards
(DECISIONS #16). Merged one key at a time, so an explicit `undefined` cannot
clobber a default.

| key | default |
|---|---|
| `newTab` | `" (opens in a new tab)"` (leading space included — it joins a flat accessible name) |
| `priceAsOf` | `"Price checked {date}."` — the `{date}` placeholder is required |

Those two are the only strings the card renders. The type also carries
`disclosureAffiliate`, `disclosureSponsored` and `disclosureGifted` — "Paid
link: if you buy through it, we earn a commission.", "Sponsored: the maker
paid for this placement.", "Gifted: the maker provided this product free of
charge." — which the card printed before DECISIONS 27 and no longer prints
anywhere. They survive as wording to copy into a shelf's `disclosure` or a
card's `reason`, and as the sentence the build error quotes at an author who
declared a relationship and no `disclosedBy`. That error quotes the English
constant rather than your overrides, so translating these three through
`strings` changes nothing anyone sees; `<ProductShelf strings>` is where a
translated group sentence goes.

## Anatomy

```
article.blocks-product-card                 [data-blocks-part="product-card"]
│  data-blocks-layout="stacked|inline"
│  data-blocks-relationship="affiliate|sponsored|gifted"   (when set)
│  data-blocks-disclosed-by="shelf|description"            (when set)
│  data-blocks-linked                                      (when there is a url)
│  data-blocks-whole-card                                  (wholeCard, and a url)
└─ div.blocks-product-card__body            [product-card-body]
   ├─ div.blocks-product-card__plate        [product-card-plate]
   │  └─ img.blocks-product-card__image     [product-card-image]
   │     — or —
   │     span.blocks-product-card__monogram [product-card-monogram]  aria-hidden
   └─ div.blocks-product-card__text         [product-card-text]
      ├─ h3.blocks-product-card__name       [product-card-name]
      │  └─ a.blocks-product-card__link     [product-card-link]   ::after is the card's hit area
      │     ├─ span.…__title                [product-card-title]
      │     ├─ span.…__host                 [product-card-host]      (host="show")
      │     └─ span.…__new-tab              [product-card-new-tab]   (newTab, visually hidden)
      ├─ p.blocks-product-card__reason      [product-card-reason]
      └─ div.blocks-product-card__facts     [product-card-facts]
         ├─ p.…__price                      [product-card-price]
         │  └─ span.…__price-note           [product-card-price-note]
         └─ p.…__availability               [product-card-availability]
```

`data-blocks-linked` exists so the hover response can be scoped to cards that
actually link without a `:has()` selector — an engine without `:has()` would
invalidate the whole selector list and take the `:focus-within` rule down with
it. `data-blocks-whole-card` is stamped only when there is a link for the
overlay to belong to, and is what the hover plane and the `::after` hit area
key on. `data-blocks-disclosed-by` is how `<ProductShelf>` finds the members
that point at its sentence — the one half of that claim a build can check.

## Theming

| token | default | what it does |
|---|---|---|
| `--blocks-product-card-margin-block` | `0` on a shelf item, `--blocks-space-8` standalone | Flow spacing. A kit cannot name your flow system, so this is the knob (the tabs precedent, DECISIONS #8). |
| `--blocks-product-card-radius` | `--blocks-radius-3` | The card's corner rounding. |
| `--blocks-product-card-pad` | `--blocks-space-3` | Padding inside the text block, and the inset around the picture plate in the `inline` layout. |
| `--blocks-product-card-plate-ratio` | `4 / 3` | The picture plate's aspect ratio. Every card in a row must share one, or the rows go ragged; `1` gives the marketplace square. |
| `--blocks-product-card-plate-size` | `6rem` | The plate's column width in the `inline` layout. |
| `--blocks-product-card-plate-bg` | `--blocks-bg-row` | The plate's plane — decoration behind the photograph. |
| `--blocks-product-card-plate-inset` | `--blocks-space-2` | Air between the photograph and the plate's edge. |
| `--blocks-product-card-facts-push` | `0` | Set to `auto` to push the price and availability to the card's bottom edge, so prices line up across a shelf's row. Only does anything on a card something else has made taller than its content — a shelf that is not `hug`. Worth it when every card in the row *has* a price; when they do not, it puts a hole between the name and the price of the ones that do, which is why it is not the default. |
| `--blocks-product-card-reason-gap` | `--blocks-space-2` | The step between the link block (name + host) and the sentence under it. |
| `--blocks-product-card-link-decoration` | `none` | Set to `underline` to underline the name at rest. Note that the hover/focus underline applies only when `wholeCard` is off: on a whole-card target it points at the heading while the hit area is the card, so the card's own response carries the state instead. |
| `--blocks-product-card-hover-bg` | `--blocks-bg-row` | The plane a whole-card target moves to on hover. Measured against the card at 1.09:1 light · 1.18:1 dark — it encodes nothing, so it owes no floor; what it owes is to be noticed. |

Data-part styling:

```css
[data-blocks-part="product-card-price"] {
  font-variant-numeric: tabular-nums;
  font-weight: var(--blocks-weight-medium);
}
```

Contrast, computed with the WCAG 2.x relative-luminance formula (light · dark)
against the kit's default palette and recorded in `product-card.css`:
name/price 19.80:1 · 17.18:1; reason, host and availability 8.45:1 · 9.65:1;
monogram 7.75:1 · 8.14:1; the name's underline, where it is drawn at all,
17.93:1 · 14.23:1. The card hairline (1.26:1 · 1.26:1), the plate's hairline
(1.16:1 · 1.04:1), the plate against the card (1.09:1 · 1.18:1) and the
whole-card hover fill against it (the same pair, the same plane) carry no
meaning and owe no text contrast — every fact on the card is words.

**The plate's hairline is nearly invisible in dark (1.04:1), and that is the
design.** On screen the picture region is bounded by the plane change — the
plate is `--blocks-bg-row` against the card's `--blocks-bg-raised`. The
hairline is there for the two states that drop backgrounds and so cannot use
that boundary: forced colours, where the fill is the system's, and print,
where browsers discard backgrounds by default. Darkening it to be visible on
screen would only draw a second boundary beside one that already reads.

These ratios describe the **defaults the kit ships**. The card's ink
(`--foreground`), accent (`--primary`), planes (`--card`, `--muted`) and
hairlines (`--border`) all bridge shadcn variables, so a page that defines
those paints its own palette and owns the ratios that result. The secondary
ink is the kit's own value rather than a bridged one, so it moves only when
you move it.

## Accessibility

### Semantics

- The card is **not** an anchor. Its name is, as one `<a>` inside one heading,
  so one card contributes exactly one link and one heading. The accessible
  name is the product plus the destination host — "Anker 737 Power Bank
  example.com" — and nothing else.
- **The whole card is the hit area anyway**, and the two facts are
  independent: `wholeCard` stretches the anchor's `::after` over the body
  without touching what the anchor wraps. That is the difference between this
  and the whole-card `<a>` it was extracted from, whose accessible name was
  the product name, the reason, the host and the new-tab note run together.
- The card prints **no disclosure**. A marked card names where its sentence
  lives instead, and the sentence itself is the shelf's or the author's own
  words in `reason` — see [Where the disclosure lives](#where-the-disclosure-lives).
- The heading level is yours (`headingLevel`), so a card never dictates the
  page outline.
- A card with no `url` renders no anchor at all: no `href=""`, no empty tab
  stop, no hit-area overlay, and no hover response that promises something the
  card cannot do.
- The monogram is `aria-hidden`: the name is right beside it as real text, and
  two letters are not a product name.

### Keyboard

| key | what it does |
|---|---|
| <kbd>Tab</kbd> | Moves to the card's link — the only tab stop the card contributes. A card with no `url` contributes none. |
| <kbd>Enter</kbd> | Follows the link (the platform's; the component adds no key handling of any kind). |

There is no JavaScript in this component, so there is nothing to fail: every
behavior above is the browser's.

### Screen-reader behavior

Reading linearly, a card is: the picture (silent — `alt=""` by default), then
the heading and its link, then the reason, then the price and its date. On a
shelf, the row's one disclosure is read with the row — before the cards or
after them, depending on `disclosurePlacement`. Arriving at the link directly
— Tab, a link rotor, a heading rotor — the name is the product and its host,
and nothing is announced as its description.

**A card marked `disclosedBy="description"` has its disclosure inside the
reason**, so a reader who arrives at the link by rotor meets the sentence only
when they read on. That is the trade the two homes make against each other:
the shelf's sentence is a separate element the reader passes once for a whole
row, and the description's is the first thing under the name of the one card
it is about.

### Target size

The link is `min-block-size: 2.75rem` — 44px at a 16px root, scaling with the
reader's font size — and its inline size is the card's text column, so the
smaller axis is always the block one and WCAG 2.5.5's 44×44 ideal is met in
every configuration, including a one-line name with `host="off"` (where the
text box alone would be 19.2px). Spacing to the nearest other target on a
shelf is the gap plus two card paddings, 2.5rem, so WCAG 2.5.8's
undisturbed-circle exception is satisfied several times over as well.

### What the build guards enforce

Component path (`assertProductCard`, run in the skin's frontmatter):

- `heading` is present and non-empty.
- A declared `relationship` names where its disclosure lives: `disclosedBy`
  is required, and omitting it fails the build with the kit's wording for that
  relationship quoted in the message, so the sentence is at hand for either
  home. `relationship="affiliate"` on a card with no `url` is refused.
- The shelf half of that claim is checked by `<ProductShelf>`, which refuses
  to build when a member says `disclosedBy="shelf"` and the row prints no
  sentence. The description half cannot be checked by anything.
- `javascript:` and `data:` hrefs are refused, compared the way the URL parser
  compares them (tab, newline and carriage return are stripped before the
  scheme is read, so `java&#9;script:` is caught too).
- `host` is `"show"` or `"off"`; there is no third mode.
- `newTab` requires a non-empty announcement string and a `url`.
- `price` requires `priceAsOf` and vice versa; a translated `priceAsOf`
  template must keep its `{date}` placeholder.
- `imageAlt` without `image`, `imageWidth` without `imageHeight`, an empty
  `image`/`reason`/`availability`/`mark`, and an out-of-range `headingLevel`
  or `layout` are all refused.

Markup path (`assertProductCardMarkup(body, file, format)`), for hand-written
`.md` — the path that still requires a printed sentence, because it has no
`disclosedBy` and no shelf behind it:

- A card carries a disclosure element whenever **either** channel declares a
  relationship: `data-blocks-relationship` on the card root, **or**
  `rel="sponsored"` on the link. The root attribute paints nothing, so an
  author editing a copied block drops it without anything looking broken —
  and `rel="sponsored"` is itself a declaration that the link is paid, made to
  search engines. A card that tells a crawler and not the reader does not
  build.
- The disclosure **precedes** the link in source order.
- The disclosure is not `.blocks-visually-hidden`, not `[hidden]` (including
  `hidden="until-found"`), not `aria-hidden="true"`, and not empty, letterless
  (`*`, `—`, `💰`, `123` — a mark the reader has to decode says less than a
  bare label, not more) or a bare label (`ad`, `sp`, `spon`, `collab`,
  `thanks`, `ambassador`, `partner`, `sponsored` alone, and their kin). The
  letterless test reads the raw string for any Unicode letter, so a disclosure
  written in Japanese, Arabic or any other non-Latin script passes untouched.
- The link points at the disclosure with `aria-describedby`.
- A paid link carries `rel="sponsored"`.
- A `target="_blank"` link carries its announcement span and `rel="noopener"`.
- In `mdx`, hand-written card markup is refused outright in favour of the
  component, which runs the stricter half of the contract.

### Support matrix

No cell leaves "not yet verified" without a named human test and a date
(AGENTS.md).

| AT + browser | result | date |
|---|---|---|
| NVDA + Firefox (Windows) | not yet verified | — |
| JAWS + Chrome (Windows) | not yet verified | — |
| VoiceOver + Safari (macOS) | not yet verified | — |
| TalkBack + Chrome (Android) | not yet verified | — |

## Anti-patterns

- **Do not make the whole card an `<a>`** in order to make the whole card
  clickable. The component this was extracted from did, and the accessible
  name became the product name, the reason, the host and the new-tab note
  concatenated into one string — a paragraph where a link rotor wants a
  phrase. `wholeCard` gives you the same target area by stretching the
  anchor's `::after`, and costs nothing but a mouse-selectable reason. If you
  restyle the card, keep the anchor on the name.
- **Do not add a second link to the card** ("View", "Buy now") pointing at the
  same destination. Two rotor entries, one destination, and a speech-input
  user now has to guess which one they meant.
- **Do not line-clamp the reason.** The source clamped it to four lines with
  no cue that anything had been cut: screen readers got the whole sentence and
  eyes got four lines. If a reason regularly overruns, the reason is too long
  — a card is a recommendation, not a review. There is deliberately no clamp
  knob.
- **Do not replace the sentence with a badge, an icon, or an asterisk.** A
  token is exactly the shape the FTC's guidance names as insufficient, and a
  badge is a colour-only signal besides (WCAG 1.4.1). On the markdown path the
  build refuses the asterisk, the dagger, the emoji and the bare number
  outright — a disclosure with no letters in it is the empty string wearing a
  mark. On the component path nothing can read your prose, so this one is
  yours to keep.
- **Do not hide the disclosure from anyone.** `aria-label`, a visually hidden
  span, `aria-hidden`, a `title` attribute and a tooltip are each the same
  defect in a different direction: a sentence one class of reader gets and
  another does not. The markdown guard refuses them; on the component path a
  shelf's `disclosure` and a card's `reason` are both ordinary rendered text,
  so the shapes are not available to reach for.
- **Do not say `disclosedBy="description"` and then not write the
  disclosure.** Nothing checks it — that is what makes it a claim rather than
  a setting — and a card whose `reason` never mentions the connection is
  exactly the failure the prop exists to prevent, now with a build that has
  been told otherwise.
- **Do not put the row's sentence somewhere the row is not.** A page-level
  paragraph at the top of an article does not travel with a shelf a reader
  reached from a search result or by scrolling past it. `<ProductShelf
  disclosure>` prints one line touching the row; keep it there.
- **Do not print the same sentence on every card.** Six copies of one
  disclosure is not six times the diligence — it is the noise that stops it
  being read (DECISIONS 25).
- **Do not set `relationship` on a card that has no material connection** in
  order to look scrupulous. The prop is a claim; a false one is the same
  problem in reverse.
- **Do not print a price you cannot keep fresh.** The kit will not fetch it
  for you (by design — see the charter in DECISIONS), and the required
  `priceAsOf` is there so a stale number is at least a dated one. If you
  cannot maintain the date, omit both and let the destination say what it
  costs.
- **Do not pass a `title` attribute on the card root** to hold extra
  information. It is not reachable by keyboard, does not survive touch, and
  does not print.
