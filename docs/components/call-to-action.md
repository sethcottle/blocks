---
name: call-to-action
title: Call to action
description: An in-article action card — a heading, an optional badge, one sentence, and exactly one control. The card is never the control, an action that leaves the site says so in text before it is taken, and the heading level is the page's choice. Zero JavaScript.
category: content
a11y_summary: The card holds exactly one focusable element by construction (the heading and the sentence are string props, not slots), so a screen reader meets a short control name rather than the whole card concatenated into one link; the destination host is rendered inside the control as visible text that everyone gets or nobody does; the heading level is a prop, guarded to 2–6; new tabs are off by default (WCAG G200) and, when on, carry a visually hidden announcement (G201) and rel="noopener noreferrer" the build guard refuses to let you drop.
---

## Install

```bash
npx shadcn@latest add @blocks/call-to-action
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/call-to-action/` into your project
(conventionally `src/components/blocks/call-to-action/`) —
`CallToAction.astro`, `call-to-action.css`, and `guards.ts` travel together.
The component paints inside `@layer blocks.components` and consumes
`--blocks-*` tokens, so `@blocks-md/core`'s entry stylesheet must be imported
once per site (usually in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the card is static content and ships zero
JavaScript.

## Usage

Astro (or MDX with the component available):

```astro
---
import CallToAction from '@/components/blocks/call-to-action/CallToAction.astro';
---

<CallToAction
  badge="Free"
  heading="Move a site onto the kit"
  description="The migration guide walks through swapping one component at a time, starting with the ones that already pass."
  action={{ as: 'link', label: 'Read the migration guide', to: 'https://example.com/docs/migration' }}
/>
```

**Which action to use.** There are two, and the choice is about what happens
next rather than about how it looks — both render as the same control.

| Use                             | When                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `as: 'link'`                    | The reader **goes somewhere**: a guide, a download page, a pricing page, another site. This is the common case.        |
| `as: 'submit'`                  | The action **starts something in your own flow** and the request itself is the point: requesting an invite, joining a waitlist, opening a prefilled search on another service. It renders a real `<form action method>` with a `<button type="submit">` inside it, so it works with JavaScript disabled. |

If you find yourself wanting a third kind — a button that runs your own
script — write the `submit` form and intercept its `submit` event in your own
code. The served form still works when your script does not, which is the
rule the kit will not bend: a control whose name arrives before its behaviour
is worse than no control (conventions §1.2).

A submit, with hidden fields:

```astro
<CallToAction
  badge="Beta"
  heading="Put your name down for the beta"
  description="One POST to your own endpoint; the kit contributes the markup and nothing else."
  action={{
    as: 'submit',
    label: 'Request an invite',
    to: 'https://example.com/api/beta',
    method: 'post',
    fields: { plan: 'beta', source: 'docs-cta' },
  }}
/>
```

`fields` become `<input type="hidden">`. On a `get` submit they become the
query string — which is why a query written into `to` on a `get` submit is a
build error: the platform replaces it.

**Heading level.** Default `3`. Pass the level that fits the outline where
the card lands:

```astro
<CallToAction headingLevel={2} heading="…" description="…" action={{ as: 'link', label: '…', to: '/…' }} />
```

**New tabs.** Off by default. When on, the announcement and
`rel="noopener noreferrer"` are not optional:

```astro
<CallToAction
  heading="Check whether it is us or you"
  description="The status page reports every region separately."
  action={{ as: 'link', label: 'Open the live status page', to: 'https://status.example.com/', newTab: true }}
/>
```

**Translating.** Two strings, both overridable; `{host}` is a placeholder so
the word order is the translator's:

```astro
<CallToAction
  strings={{ destination: 'sur {host}', newTab: ' (s’ouvre dans un nouvel onglet)' }}
  …
/>
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one:

```html
<div class="blocks-call-to-action" data-blocks-part="call-to-action">
  <p class="blocks-call-to-action__badge" data-blocks-part="call-to-action-badge">Free</p>
  <h3 class="blocks-call-to-action__heading" data-blocks-part="call-to-action-heading">Move a site onto the kit</h3>
  <p class="blocks-call-to-action__description" data-blocks-part="call-to-action-description">The migration guide walks through swapping one component at a time, starting with the ones that already pass.</p>
  <a class="blocks-call-to-action__action" data-blocks-part="call-to-action-action" href="https://example.com/docs/migration"><span class="blocks-call-to-action__label" data-blocks-part="call-to-action-label">Read the migration guide</span> <span class="blocks-call-to-action__destination" data-blocks-part="call-to-action-destination">(example.com)</span></a>
</div>
```

The submit form, by hand:

```html
<div class="blocks-call-to-action" data-blocks-part="call-to-action">
  <h3 class="blocks-call-to-action__heading" data-blocks-part="call-to-action-heading">Put your name down for the beta</h3>
  <p class="blocks-call-to-action__description" data-blocks-part="call-to-action-description">One POST to your own endpoint.</p>
  <form class="blocks-call-to-action__form" data-blocks-part="call-to-action-form" action="https://example.com/api/beta" method="post">
    <input type="hidden" name="plan" value="beta" data-blocks-part="call-to-action-field">
    <button class="blocks-call-to-action__action" data-blocks-part="call-to-action-action" type="submit"><span class="blocks-call-to-action__label" data-blocks-part="call-to-action-label">Request an invite</span> <span class="blocks-call-to-action__destination" data-blocks-part="call-to-action-destination">(example.com)</span></button>
  </form>
</div>
```

Type the host exactly as the URL gives it (a leading `www.` is fine either
way — it is normalised on both sides) — the guard reads it back and refuses a
card whose destination text names somewhere other than where the action goes.
Every host-shaped word in that span is compared **whole**, so a near miss is
refused rather than accepted: `(secure.b.com)` on an action going to `b.com`,
or `(banka.co)` on one going to `a.co`, both fail the build. A name that merely
*contains* the real host is the shape a spoof takes, and on this path the guard
is the only defence — the component path derives the host and cannot be typed
at all.

(The single space between the label span and the destination span is
load-bearing: they are flex items, so a whitespace-only text node between them
generates no box and nothing moves — but without it the flat accessible name
is "Read the migration guide(example.com)". A box boundary is a line break to
most assistive technology and is not guaranteed to be a word boundary to any
of it.)

Wire the hand-written path into your build so a stripped card refuses to build
(see Accessibility → build guards):

```ts
import { assertCallToActionMarkup } from '@/components/blocks/call-to-action/guards';

// wherever you load content, e.g. per collection entry:
assertCallToActionMarkup(entry.body, `src/content/posts/${entry.id}.md`);

// component-capable content (.mdx) runs the same guard with format "mdx",
// which refuses hand-written card markup outright — there the component is
// available, and only the component runs the badge, headingLevel, refused-scheme,
// and GET-query rules:
assertCallToActionMarkup(entry.body, `src/content/posts/${entry.id}.mdx`, 'mdx');
```

## Props

| Name          | Type                                | Default      | Description                                                                 |
| ------------- | ----------------------------------- | ------------ | --------------------------------------------------------------------------- |
| `heading`     | `string`                            | — (required) | The card's heading, and its only entry in the document outline. Empty is a build error. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6`             | `3`          | The heading's level. The page's choice: one step below the section the card sits in. There is no `h1`. Anything else is a build error. |
| `description` | `string`                            | — (required) | One sentence saying what taking the action does. A plain string, not a slot — a link inside it would be a second control. Empty is a build error. |
| `badge`       | `string`                            | —            | A short label above the heading. Empty, longer than 32 characters (counted as graphemes, so a translated or emoji badge is charged what a reader counts), or ending in sentence punctuation in any script (`.` `!` `?` `。` `！` `？` `।` `؟` `…` — the Unicode `Sentence_Terminal` property, plus the ellipsis) is a build error — see Accessibility. |
| `action`      | `CallToActionAction`                | — (required) | The one action. See below.                                                    |
| `destination` | `'show' \| 'off'`                   | `'show'`     | Whether the destination host is rendered inside the control. `'show'` renders it as text that **also joins the accessible name**; `'off'` renders it for nobody. There is deliberately no third mode, and an unknown value is a build error. |
| `strings`     | `Partial<CallToActionStrings>`      | see below    | Overrides for the component's own text.                                       |
| `class`       | `string`                            | —            | Extra classes on the root, appended after the component's own.                 |

`CallToActionAction` is one of two shapes:

| Field     | Type                    | Default      | Description                                                                       |
| --------- | ----------------------- | ------------ | ----------------------------------------------------------------------------------- |
| `as`      | `'link'`                | — (required) | Renders `<a href>`.                                                                 |
| `label`   | `string`                | — (required) | The control's visible text and the first half of its accessible name. Empty is a build error. |
| `to`      | `string`                | — (required) | Where it goes, rendered as `href`. `javascript:` and `data:` are refused outright.   |
| `newTab`  | `boolean`               | `false`      | Opens in a new tab, announced, with `rel="noopener noreferrer"`.                     |

| Field     | Type                     | Default      | Description                                                                      |
| --------- | ------------------------ | ------------ | ---------------------------------------------------------------------------------- |
| `as`      | `'submit'`               | — (required) | Renders `<form action method>` with a `<button type="submit">` inside it.          |
| `label`   | `string`                 | — (required) | The button's visible text and the first half of its accessible name.               |
| `to`      | `string`                 | — (required) | Where the form posts, rendered as the form's `action`. Your endpoint; the kit never touches it. |
| `method`  | `'post' \| 'get'`        | `'post'`     | POST for anything that changes state; GET for a handoff that only reads. A `?` in `to` on a GET submit is a build error. |
| `fields`  | `Record<string, string>` | —            | Hidden inputs carried with the submit, so the form works with no script running.   |
| `newTab`  | `boolean`                | `false`      | Submits into a new tab, announced.                                                 |

**Strings** (conventions §6 — every human-readable string the component
contributes is overridable, with an English default):

| Key           | Default                   | Description                                                                     |
| ------------- | ------------------------- | --------------------------------------------------------------------------------- |
| `destination` | `'({host})'`              | Where the action goes, rendered as **visible** text inside the control. `{host}` is replaced with the host derived from the URL; the placeholder must survive a translation, and a template without one is a build error. Emptying it while a host would be rendered is a build error too. |
| `newTab`      | `' (opens in a new tab)'` | Visually hidden text inside a control that opens a new tab. The leading space is part of the string: it joins a flat accessible name. Emptying it while the action opens a new tab is a build error. |

Overrides are merged one key at a time, never spread, so an
explicit-`undefined` forwarded from a caller's optional prop cannot clobber a
default and ship an unannounced new tab (DECISIONS entry 11).

## Anatomy

```text
div.blocks-call-to-action                      data-blocks-part="call-to-action"
├── p.blocks-call-to-action__badge             data-blocks-part="call-to-action-badge"        (only with `badge`)
├── h2–h6.blocks-call-to-action__heading       data-blocks-part="call-to-action-heading"      (tag from `headingLevel`)
├── p.blocks-call-to-action__description       data-blocks-part="call-to-action-description"
└── ONE of:
    a.blocks-call-to-action__action            data-blocks-part="call-to-action-action"       (as: 'link'; target/rel only with newTab)
    ├── span.blocks-call-to-action__label      data-blocks-part="call-to-action-label"
    ├── " "                                    (explicit text node — keeps the flat accessible name two words)
    ├── span.…__destination                    data-blocks-part="call-to-action-destination"  (only with destination="show" on an http(s) URL)
    └── span.…__new-tab                        data-blocks-part="call-to-action-new-tab"      (only with newTab; .blocks-visually-hidden)

    form.blocks-call-to-action__form           data-blocks-part="call-to-action-form"         (as: 'submit')
    ├── input[type=hidden]                     data-blocks-part="call-to-action-field"        (one per `fields` entry)
    └── button[type=submit].…__action          data-blocks-part="call-to-action-action"
        └── (the same three spans)
```

**The card contains exactly one focusable element, by construction.** The
heading and the sentence are string props rather than slots, and the action is
the only element in the subtree that can hold an `href` or a submit — so there
is no shape of these props that renders a second control, and no slot through
which one could arrive. That is a property of this component you can verify by
reading it, rather than a rule a reviewer has to police.

On the component path the destination host is **derived from the URL**, never
authored, so it cannot disagree with where the action goes. It is omitted for
anything that is not an http(s) URL: a root-relative action goes nowhere the
reader is not already, so there is nothing to disclose.

The badge sits **first in the DOM and first on screen**, so reading order and
visual order agree (WCAG 1.3.2). See Accessibility for what that placement
costs and what the guards do about it.

## Theming

Component-local tokens (the per-instance API):

| Token                                    | Default              | Description                                                       |
| ---------------------------------------- | -------------------- | ------------------------------------------------------------------- |
| `--blocks-call-to-action-margin-block`   | `--blocks-space-8`   | Block margins on the root. Collapsing margins mean an existing prose flow gap wins where it is larger. |
| `--blocks-call-to-action-padding`        | `--blocks-space-5`   | Padding inside the card.                                            |
| `--blocks-call-to-action-radius`         | `--blocks-radius-3`  | Corner radius.                                                      |
| `--blocks-call-to-action-bg`             | `--blocks-bg-raised` | The card's plane. Changing it means re-measuring every pair below against the new plane. |
| `--blocks-call-to-action-edge`           | `--blocks-rule`      | The card's hairline border. Restated as `CanvasText` under forced colours, so `transparent` cannot delete it there. |
| `--blocks-call-to-action-badge-edge`     | `--blocks-ink-faint` | The badge's pill outline.                                           |
| `--blocks-call-to-action-gap`            | `--blocks-space-4`   | The row gap between the card's stacked parts. The card zeroes its children's block margins and states this instead — a `<p>` arrives carrying the consumer's paragraph margin, and letting that be the spacing made the card's top inset its padding plus a stray while the bottom was padding alone. |
| `--blocks-call-to-action-action-gap`     | `--blocks-space-4`   | The EXTRA gap between the sentence and the control, on top of the row gap. One knob for both variants: it lands on the `<form>` in a submit card and on the `<a>` itself in a link card, so the two print the same rhythm. |
| `--blocks-call-to-action-heading-size`   | `--blocks-fs-prose`  | Heading type size.                                                  |
| `--blocks-call-to-action-action-bg`      | `--blocks-accent`    | The control's fill.                                                 |
| `--blocks-call-to-action-action-bg-hover` | 90% of the fill over the card | The fill on hover and keyboard focus. Derived with `color-mix`, so retinting the fill retints the hover with it. Measured on the defaults: light `#2e2e2e` (label 13.01:1), dark `#d0d0d0` (label 11.62:1). |
| `--blocks-call-to-action-action-edge-hover` | 90% of the edge over the card | The border on hover and focus, derived the same way. |
| `--blocks-call-to-action-action-ink`     | `--blocks-accent-on` | The control's text.                                                 |
| `--blocks-call-to-action-action-edge`    | `--blocks-accent`    | The control's border.                                               |

The default control pair — `--blocks-accent-on` on `--blocks-accent` — is
17.18:1 in the light theme and 14.23:1 in the dark one, computed with the WCAG
2.x relative-luminance formula against the kit's default palette. Both tokens
bridge shadcn variables (`--primary-foreground` on `--primary`), so a page that
sets a brand primary paints its own control and owns the ratio that results.
**If you retint that pair, measure it.** The token names are a per-instance
API, not an invitation to skip the arithmetic; the kit cannot check a value it
never sees.

The kit's default accent is neutral — near-black on light, near-white on dark —
so the control reads as a solid ink block rather than as a coloured button, and
`--blocks-accent-on` is the only thing that may sit on it: `--blocks-ink` on
`--blocks-accent` measures 1.10:1 light / 1.21:1 dark.

Every element carries a `data-blocks-part` hook (`call-to-action`,
`call-to-action-badge`, `call-to-action-heading`, `call-to-action-description`,
`call-to-action-form`, `call-to-action-field`, `call-to-action-action`,
`call-to-action-label`, `call-to-action-destination`,
`call-to-action-new-tab`):

```css
[data-blocks-part='call-to-action-badge'] {
  font-variant-numeric: tabular-nums;
}
```

**One thing to watch: an unlayered link policy will repaint the control.**
The kit's component CSS lives in `@layer blocks.components`, and an unlayered
consumer rule beats every layered one no matter how specific — that is the
point of the layer contract (DECISIONS entry 3), and it is what makes the kit
themeable without `!important`. But a site-wide
`main a { color: inherit; text-decoration: underline }` applies to this
control too, which throws away the measured fill pair and paints a link's
underline on a button. Exclude the kit's control from your link policy:

```css
main a:not(.blocks-call-to-action__action) {
  color: inherit;
  text-decoration: underline;
}
```

(The playground's layout does exactly this, and the reasoning is in a comment
there. It is worth doing once, broadly: an app-level rule on an ELEMENT —
`a`, `p`, `ol` — reaches inside every component built from that element, and
the kit deliberately cannot defend itself, because a consumer's own prose
system is supposed to win.)

**The control answers like a button, not like a link.** Hover and keyboard
focus move the FILL — 90% of the accent over the card, the treatment shadcn
gives its own primary button — rather than underlining the label. An
underline is how a run of text says it is a destination; this is a filled,
bordered, padded box on its own line, and readers tell it from a link by its
shape at rest. WCAG 1.4.1 is satisfied without the underline because 1.4.1 is
about colour alone conveying *information*, and hover is feedback about the
pointer, not information — the control's identity is its box, for everyone,
before any pointer arrives. Keyboard readers get the focus ring, which is
geometry.

## Accessibility

**Semantics.** A plain `<div>` holding a real heading, a real paragraph, and
one real control. The card itself gets no landmark and no ARIA role: `<aside>`
inside prose publishes a complementary landmark for what is often three lines,
and an invented role announced in front of real text is noise. The heading is
the card's handle — it is what a reader moving by heading lands on, and what
puts the card in the outline.

The `link` variant adds nothing beyond that: div, heading, paragraph, anchor.
The `submit` variant necessarily adds one element — the `<form>`, which is what
makes a no-JS submit real — and HTML-AAM maps a `<form>` to the ARIA `form`
role, which is a landmark role. It is left **unnamed on purpose**: naming it
would publish one landmark per card in an article that might hold three, and
the name that matters — the one a reader acts on — is the button's. Screen
readers differ in whether they list an unnamed form at all; the kit does not
lean on that, it simply declines to add a name with no reader benefit behind
it. Same reasoning the gallery records for its conditional wrapper (DECISIONS
entry 14), applied to the one element this component cannot omit. It is stated
here rather than left for someone to find in the accessibility tree.

**The whole-card link is banned, and the ban is structural.** The audit of the
source site's `GearCard` measured what the pattern costs: an `<a>` wrapped
around a card concatenates every word inside it into one accessible name —
name, then reason, then host, then the new-tab note — and hands a screen
reader user a single unusable string in a rotor where every other entry is a
phrase. It also takes the words away *as words* (nothing inside a link can be
selected without dragging the link), and collapses a block a sighted reader
scans in three parts into one tab stop. This component cannot be built that
way: the root is a `<div>`, the text is props, and the markup guard refuses a
hand-written root that is an `<a>`, a `<button>`, or anything carrying `href`,
`onclick`, or `role="link"/"button"`.

**An action that leaves the site says so, in text, before it is taken.** The
destination host is rendered **inside** the control as visible document text,
which is also what puts it in the accessible name: "Read the migration guide
(example.com)". There are exactly two honest states — `destination="show"`,
where it is rendered *and* read, and `destination="off"`, where nobody gets it
— and the guard refuses a third. Information shown to sighted readers and
hidden from assistive technology is not a mode; it is the defect link-list was
extracted to remove, and it would also put the control at odds with SC 2.5.3
(Label in Name), since a speech-input user saying what they can see would not
match what the browser has.

The new-tab announcement runs the other way — read but not seen — and that is
the kit's existing G201 treatment rather than an exception to the rule above:
it announces a *behaviour of the control*, not a fact about the offer, and the
asymmetry runs the safe direction (nobody is told less than anyone else about
where the action goes).

**The badge is a label, never a fact's only home.** It carries meaning in
three channels: the word, its position above the heading, and the pill's
shape. Colour is not one of them (WCAG 1.4.1) — remove every colour and the
badge still reads. But it sits *before* the heading, so a reader moving
through the page by heading never meets it, which is why the guard refuses an
empty badge (a pill whose only content is its shape), a badge over 32
graphemes, and a badge that ends in sentence punctuation — in any script, via
the Unicode `Sentence_Terminal` property rather than an ASCII `.!?` list, so
the rule still applies to the translated badges the strings architecture
exists for. Anything that matters belongs in `description`, where every reader
meets it in reading order.

**Keyboard.**

| Key           | Result                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| `Tab`         | Moves to the card's one control. The card itself is not a stop; neither is the heading or the sentence. |
| `Shift + Tab` | Moves back out of it.                                                                                |
| `Enter`       | Follows the link, or submits the form. Modified activations (`Ctrl`/`Cmd`, middle-click) behave as the browser intends — the component intercepts nothing. |
| `Space`       | Activates the submit button (the platform's own button behaviour). It scrolls the page on a link, as it should. |

There is no roving tabindex, no arrow handling, and nothing to re-implement.

**Target size.** The control is at least 44 × 44 CSS pixels, and the
arithmetic is stated rather than assumed. At the kit's default root size:
block axis = 22.5px label line box (15px `--blocks-fs-body` × 1.5
`--blocks-lh-normal`) + 24px block padding (`--blocks-space-3` at both ends) +
2px border = **48.5px**, with a `2.75rem` floor holding it at 44px if the type
is scaled down. Inline axis = 40px inline padding (`--blocks-space-5` at both
sides) + 2px border + the label, which the guard refuses to let be empty:
**≥ 50px**. Both clear the 44 × 44 ideal of WCAG 2.5.5 as well as the 24 × 24
minimum of 2.5.8, so the spacing exception is never needed — which is just as
well, since a card has exactly one target and the nearest neighbour is
whatever the page put outside it, at least 52px away (the card's 2rem block
margin plus its 1.25rem padding).

**Screen reader behaviour.** The card reads as a paragraph (the badge, where
one exists), then a heading at the level you chose, then a paragraph, then one
control. The control's name is short and complete: "Read the migration guide
(example.com)", or "Open the live status page (status.example.com) (opens in a
new tab)". Nothing else in the card is inside that name — which is the whole
design.

**Served HTML, and what a reader with no JavaScript gets.** All of it. There
is no behavior module, nothing is gated on `data-blocks-ready`, and nothing is
hidden that a script would reveal: the link navigates and the form submits
because they are a real `<a href>` and a real `<form action method>` with real
hidden inputs. The kit ships no fetch, no analytics call, no identity flow, no
payment step, and no third-party script in any variant — the card is inert
until you point it at your own destination, and it makes no network request of
its own at any point.

**Print.** Nothing is hidden and nothing rearranges, so there is nothing to
restore. Three print rules exist for paper's own failure modes: a card never
breaks across a page; the control loses its fill and prints as an outlined box
in full ink (light `--blocks-ink` on white: 19.80:1) — without that rule the light
theme's near-white control ink would print on white paper as nothing at all;
and the full URL of an **absolute** action prints with the control, because
paper cannot be clicked. The two variants place it differently, and that
follows from what each has to hang it on: a link has no wrapper, so the address
is a pseudo-element on the anchor itself and prints *inside* the outlined box
on its own line — which widens that box to fit the address — while a submit's
address comes from the form's `action` and prints as a block *beneath* the
button, leaving the button its size. Root-relative actions print no address:
`(/changelog/)`
looks like an address and is not one. Known limit, stated rather than papered
over: a page pinned to the dark theme prints dark-theme token values, where
`--blocks-ink` is near-white and lands at 1.04:1 on white paper. That is a
page-level concern — pin `color-scheme: light` in your own print stylesheet —
and it is true of every component in the kit.

**Forced colours.** Nothing in this component carries state or meaning in
colour, so nothing is lost when the palette collapses: the badge is a word,
the card is a box, and the control is a control because it is a link or a
button. What must not vanish is the shape, so three borders are restated in
system colours — the card and the badge in `CanvasText`, the control in
`LinkText` or `ButtonText` to match its own forced text — because a border a
consumer set to `transparent` is honoured under forced colours (only alpha is
kept), and once every plane flattens to `Canvas` those borders are the only
thing separating the card from the page and the control from the card. Hover and focus survive too: the fill
shift is a colour change forced colours will flatten, but the focus ring is
`base.css`'s outline and outlines are geometry, so a keyboard reader keeps
the state that matters. No `forced-color-adjust: none` anywhere.

**Reduced motion.** The control's only transition composes its duration from
`--blocks-transition-quick`, which `tokens.css` collapses to `0s` centrally.
This component writes no `prefers-reduced-motion` query of its own
(conventions §3).

**What the build guards enforce.** `assertCallToAction(input)` runs in the
component's frontmatter and throws at build time — naming the card by its
heading and printing the fix — when:

- `heading` or `description` is missing, empty, or whitespace;
- `headingLevel` is not a whole number from 2 to 6;
- `badge` is present but empty, longer than 32 graphemes, or ends in sentence
  punctuation in any script (a sentence in a badge is a fact where heading
  navigation cannot reach it);
- `action.as` is neither `'link'` nor `'submit'` — with the message explaining
  why there is no scripted-button third kind;
- `action.label` or `action.to` is missing or empty;
- `action.to` starts with `javascript:` — which does nothing at all in a
  document served without scripts, the state this kit's served HTML is
  contracted to work in — or `data:`. The comparison is made the way the
  browser's URL parser makes it, with tab, newline, and carriage return
  removed first, so `java&#9;script:` (which navigates perfectly well) is
  refused too;
- a link carries `method` or `fields`, which it would silently drop (tested for
  a defined value, not for the key: a wrapper forwarding optional props with
  `method: undefined` is not a mistake and is not refused);
- `method` is neither `'post'` nor `'get'`;
- a `get` submit's `to` carries a query string, which the HTML form submission
  algorithm replaces with the form data — silently, in production only;
- `fields` is not a plain object of string values, or has an entry with an
  empty name (an unnamed hidden input is never submitted);
- `destination` is anything but `'show'` or `'off'`, with the message stating
  why there is no third mode;
- `strings.newTab` is empty while the action opens a new tab;
- `strings.destination` is empty, or has lost its `{host}` placeholder, while
  a host would have been rendered.

For hand-written markup, `assertCallToActionMarkup(body, file, format?)` in
its default `"md"` form refuses: a card root that is an `<a>` or `<button>`,
or carries `href`, `onclick`, or a link/button role; a card holding anything
other than exactly one control; a missing heading, or a "heading" that is not
an `h2`–`h6`; a missing description; an empty badge; an action that is not an
`<a href>` or a `<button type="submit">` inside a `<form action>`; a
destination host that disagrees with where the action goes — compared as whole
host tokens, so `(secure.b.com)` on an action going to `b.com` is refused
rather than accepted as a substring match; a `target="_blank"`
control with no announcement span or no `rel="noopener"`; and a control with
no label span. With `format: "mdx"` it instead refuses hand-written card
markup entirely and points at `<CallToAction>`. Every message names the file,
gives a line number, and prints the fix. Fenced and inline code are stripped
first, so documenting these copy blocks in a post does not trip the rules.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## Anti-patterns

- **Do not wrap the card in a link, or add a click handler to it.** This is
  the pattern the component exists to replace. The accessible name becomes
  every word in the card, the text stops being selectable, and the three
  things a sighted reader scans separately become one tab stop. The guard
  refuses it in hand-written markup, and the component gives you no way to
  express it.
- **Do not put a second control in the card.** A link in the sentence, a
  "learn more" beside the action, a dismiss button in the corner — each of
  them turns one decision into a choice between two, and the reader tabbing
  through meets the wrong one first. If the surrounding article needs another
  link, put it in the article, where it reads as an ordinary link.
- **Do not put a fact only in the badge.** "Free until March", "3 seats left",
  "Requires an account" — a reader moving by heading lands on the heading and
  never meets the badge. Say it in the sentence and let the badge label it.
  The guard refuses the shapes that make this likely (a sentence, or anything
  over 32 graphemes); it cannot refuse the idea.
- **Do not use the badge as a status colour.** Retinting it to mean "new" or
  "deprecated" makes colour the whole message (WCAG 1.4.1). The word is the
  message; the pill is a shape.
- **Do not hide the destination from assistive technology.** Adding
  `aria-hidden="true"` to the destination span — or rendering the host in your
  own markup outside the control — recreates the asymmetry link-list was
  extracted to fix: sighted readers get destination information screen reader
  users never hear, and the accessible name stops containing text that is
  visibly part of the control (SC 2.5.3). If the host is noise, it is noise
  for everyone: `destination="off"`.
- **Do not turn `newTab` on by default across a site.** WCAG G200 is advisory
  about *when* a new window helps; it is not advisory about the cost, which is
  a back button that silently stops working. Turn it on for the cards that
  earn it, and never remove the announcement to tidy the name — translate it
  instead. The build refuses an empty one.
- **Do not label the action "Learn more", "Click here", or "Get started".**
  The label is the accessible name, and a rotor is a list of names with no
  surrounding sentence to disambiguate them. Name the action: "Read the
  migration guide", "Request an invite".
- **Do not point the action at a `javascript:` URL, and do not render a
  `<button type="button">` for your own script to wire up.** Both give the
  reader a control that does nothing in a document served without scripts —
  and the second one announces itself as a button before any behaviour exists
  to answer it (conventions §1.2). Use the `submit` form and intercept it.
- **Do not use this component for anything with a visible input.** A
  newsletter signup needs a real `<label>`, a typed input, inline error
  association, and a live region — none of which belong in a card built around
  one control. This component's `submit` variant carries hidden fields only.
- **Do not give the card an `h1`, or let one card dictate the outline.** The
  `headingLevel` is a prop for exactly this reason: a card lands inside somebody else's
  article, and a heading that skips a level is a hole in that document's
  structure (WCAG 1.3.1).
