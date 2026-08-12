---
name: subscribe
title: Subscribe
description: The in-article offer in three shapes — newsletter, subscribe-to-unlock, and get-the-report. A real form that posts to your endpoint with JavaScript disabled; gated content that is genuinely absent from the DOM rather than hidden in it; no third-party script, widget, or pixel in any variant.
category: content
a11y_summary: A real <form action method="post"> with a real <label>, type="email", autocomplete="email" and inputmode="email"; errors are inline document text associated by aria-describedby, flagged with aria-invalid, and announced by moving focus, while the form-level outcome — success and failure alike — reaches one served polite live region; the submit button is never disabled and is never the error channel; gated content is absent from the HTML until the server renders it, because visually hidden gated text is bypassable and shows crawlers what it hides from readers.
---

## Install

```bash
npx shadcn@latest add @blocks/subscribe
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/subscribe/` into your project (conventionally
`src/components/blocks/subscribe/`) — `Subscribe.astro`,
`SubscribeRuntime.astro`, `subscribe.css`, and `guards.ts` travel together.
The component paints inside `@layer blocks.components` and consumes
`--blocks-*` tokens, so `@blocks-md/core`'s entry stylesheet must be imported
once per site (usually in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

`Subscribe.astro` carries its own `<script>`, so Astro and MDX pages need
nothing else. Pages that hand-write `<blocks-subscribe>` markup import the
runtime once instead:

```astro
<script>import '@blocks-md/core/behaviors/subscribe';</script>
```

**The runtime is optional in the strong sense.** A page that never loads it
serves a form that validates (the browser's own constraint validation),
submits (the browser's own navigation), and reaches your endpoint. See
[Accessibility → What a no-JavaScript reader gets](#accessibility).

## Usage

**Newsletter** — the default. Astro (or MDX with the component available):

```astro
---
import Subscribe from '@/components/blocks/subscribe/Subscribe.astro';
---

<Subscribe
  heading="The Tuesday letter"
  description="One email a week about typography and the web."
  action="/api/subscribe"
/>
```

That is the whole minimum: a heading, a sentence, and **your** endpoint. The
kit ships no endpoint and contacts nothing.

**With consent, a hint, and fineprint** — every word is a strings key:

```astro
<Subscribe
  heading="The Tuesday letter"
  description="One email a week about typography and the web."
  action="/api/subscribe"
  consent="required"
  strings={{
    emailHint: 'We send one email a week. Nothing else, ever.',
    consent: 'Yes, email me the letter. I can unsubscribe from any issue.',
    fineprint: 'Your address is stored by our provider and used for this letter only.',
  }}
/>
```

**Subscribe to unlock.** The gated content is this component's children, and
they are rendered **only** when `unlocked` is true. You own the server half:

```astro
---
// Your session logic. This is the part blocks does not ship.
const unlocked = Astro.cookies.get('subscriber')?.boolean() ?? false;
---

<Subscribe
  variant="unlock"
  unlocked={unlocked}
  heading="Keep reading with a free subscription"
  description="The rest of this piece is for subscribers. It is free."
  action="/api/unlock"
>
  <p>The rest of the article…</p>
  <p>…however long it is.</p>
</Subscribe>
```

With `unlocked={false}` those paragraphs are **not in the HTML**. With
`unlocked={true}` the component renders them and nothing else — no card, no
wrapper element, no "you are subscribed" badge.

**Get the report.** `meta` is required here and the build refuses without it:

```astro
<Subscribe
  variant="download"
  heading="The 2026 accessible-components survey"
  description="What 40 open-source kits actually ship for keyboard and screen-reader support."
  meta="PDF, 2.4 MB, 34 pages. Also available as HTML."
  action="/api/report"
  hiddenFields={[{ name: 'asset', value: 'survey-2026' }]}
/>
```

`download` submits by navigation, so your endpoint answers the POST with the
file (a `Content-Disposition` response) or a redirect to it. No URL is built
in the browser and the behaviour is identical with the script blocked.

**Your own client.** Register a callback and point markup at it by name. The
callback is an enhancement over `action`, never a replacement — `action`
stays required, and if the handler is missing at submit time the request goes
to the action anyway:

```ts
// Anywhere that runs before a reader can press the button.
import { registerSubscribeHandler } from '@blocks-md/core/behaviors/subscribe';

registerSubscribeHandler('newsletter', async ({ values, signal }) => {
  await myProviderClient.subscribe(values.email, { signal });
  return { ok: true, message: 'Almost there — check your inbox.' };
});
```

```astro
<Subscribe heading="…" action="/api/subscribe" handler="newsletter" />
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one. Replace the four `SUBSCRIBE-ID` occurrences with
something unique per page:

```html
<blocks-subscribe class="blocks-subscribe blocks-subscribe--newsletter" data-blocks-part="subscribe" variant="newsletter" submit-mode="async">
  <h2 class="blocks-subscribe__title" data-blocks-part="subscribe-title" id="SUBSCRIBE-ID-title">The Tuesday letter</h2>
  <p class="blocks-subscribe__description" data-blocks-part="subscribe-description">One email a week about typography and the web.</p>
  <form class="blocks-subscribe__form" data-blocks-part="subscribe-form" data-blocks-subscribe-form action="/api/subscribe" method="post" aria-labelledby="SUBSCRIBE-ID-title">
    <div class="blocks-subscribe__field" data-blocks-part="subscribe-field">
      <label class="blocks-subscribe__label" data-blocks-part="subscribe-label" for="SUBSCRIBE-ID-email">Email address</label>
      <input class="blocks-subscribe__input" data-blocks-part="subscribe-input" data-blocks-subscribe-field data-blocks-error="SUBSCRIBE-ID-email-error" data-blocks-error-missing="Enter your email address." data-blocks-error-invalid="Enter an email address in the form name@example.com." id="SUBSCRIBE-ID-email" type="email" name="email" autocomplete="email" inputmode="email" spellcheck="false" autocapitalize="none" required aria-describedby="SUBSCRIBE-ID-email-error">
      <p class="blocks-subscribe__error" data-blocks-part="subscribe-error" data-blocks-subscribe-error id="SUBSCRIBE-ID-email-error" hidden><span class="blocks-subscribe__error-mark" data-blocks-part="subscribe-error-mark" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" focusable="false"><path d="M8 2.2 14.6 13.4H1.4z"></path><path d="M8 6.4v3.2" stroke-linecap="round"></path><path d="M8 11.6h.01" stroke-linecap="round"></path></svg></span><span class="blocks-subscribe__error-text" data-blocks-part="subscribe-error-text" data-blocks-subscribe-error-text></span></p>
    </div>
    <button class="blocks-subscribe__submit" data-blocks-part="subscribe-submit" data-blocks-subscribe-submit type="submit">Subscribe</button>
  </form>
  <p class="blocks-subscribe__status" data-blocks-part="subscribe-status" data-blocks-subscribe-status role="status"><span class="blocks-subscribe__status-mark" data-blocks-part="subscribe-status-mark" aria-hidden="true"><svg class="blocks-subscribe__mark--success" data-blocks-part="subscribe-status-mark-success" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="m3 8.4 3.4 3.4L13 4.8"></path></svg><svg class="blocks-subscribe__mark--error" data-blocks-part="subscribe-status-mark-error" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" focusable="false"><path d="M8 2.2 14.6 13.4H1.4z"></path><path d="M8 6.4v3.2" stroke-linecap="round"></path><path d="M8 11.6h.01" stroke-linecap="round"></path></svg></span><span class="blocks-subscribe__status-text" data-blocks-part="subscribe-status-text" data-blocks-subscribe-status-text></span></p>
</blocks-subscribe>
```

Do **not** hand-write the `unlock` variant. The gate's honesty comes from the
server deciding whether to render the content at all, and a markdown body has
already been rendered by the time anything reads it.

Wire the hand-written path into your build so a stripped subscribe box
refuses to build (see Accessibility → build guards):

```ts
import { assertSubscribeMarkup } from '@/components/blocks/subscribe/guards';

// wherever you load content, e.g. per collection entry:
assertSubscribeMarkup(entry.body, `src/content/posts/${entry.id}.md`);

// component-capable content (.mdx) runs the same guard with format "mdx",
// which refuses hand-written subscribe markup outright — there the component
// is available, and only the component runs the action, gating, and strings
// rules:
assertSubscribeMarkup(entry.body, `src/content/posts/${entry.id}.mdx`, 'mdx');
```

## Props

| Name           | Type                                | Default              | Description                                                             |
| -------------- | ----------------------------------- | -------------------- | ----------------------------------------------------------------------- |
| `heading`      | `string`                            | — (required)         | The block's heading, and with a gated variant the only thing telling a reader what is behind the gate. Empty is a build error. |
| `action`       | `string`                            | — (required)         | Where the form POSTs. **This is the whole reason the component works with JavaScript disabled.** `javascript:`, `data:`, `mailto:`, `tel:` and a bare fragment are build errors. |
| `variant`      | `'newsletter' \| 'unlock' \| 'download'` | `'newsletter'`  | Which offer this is. See Anatomy for what each renders.                 |
| `description`  | `string`                            | —                    | One sentence under the heading. Document text, not a strings key: it is this instance's content. |
| `meta`         | `string`                            | —                    | What the reader gets for their address, in words. **Required for `variant="download"`.** |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6`             | `2`                  | The heading level. A card must not dictate the page outline. Level 1 is refused. |
| `method`       | `'post'`                            | `'post'`             | Always POST. Present so the refusal of GET is visible in the API — a GET form puts the address in the query string. |
| `submit`       | `'async' \| 'navigate'`             | per variant          | How the enhanced submit behaves. `async` for `newsletter`, `navigate` for `unlock` and `download`. `unlock` cannot be `async`. |
| `handler`      | `string`                            | —                    | The name a submit callback was registered under. Only meaningful with `submit="async"`; pairing it with `navigate` is a build error. |
| `consent`      | `'off' \| 'optional' \| 'required'` | `'off'`              | Whether a consent checkbox is rendered, and whether it blocks the submit. Non-`off` requires `strings.consent`. |
| `emailName`    | `string`                            | `'email'`            | The email field's `name`. Cannot be a form member's name — see below.   |
| `consentName`  | `string`                            | `'consent'`          | The consent checkbox's `name`. Must differ from `emailName`, and cannot be a form member's name. |
| `hiddenFields` | `SubscribeHiddenField[]`            | —                    | `<input type="hidden">` fields your endpoint needs. The only field API there is — see Anti-patterns on honeypots. |
| `unlocked`     | `boolean`                           | `false`              | **The server's answer** to "has this reader already subscribed?". Only meaningful for `variant="unlock"`; `true` on another variant is a build error. |
| `id`           | `string`                            | generated            | Seeds the ids wiring label, hint, and message to the field. Empty is a build error. |
| `strings`      | `Partial<SubscribeStrings>`         | see below            | Overrides for the component's own text.                                |
| `class`        | `string`                            | —                    | Extra classes on the root, appended after the component's own.          |

`SubscribeHiddenField`:

| Field   | Type     | Description                                                                 |
| ------- | -------- | --------------------------------------------------------------------------- |
| `name`  | `string` | The field name your endpoint reads. Empty, duplicated, colliding with a visible control's name, or colliding with a form member's name is a build error. |
| `value` | `string` | Its value. Must be a string — stringify yourself so you decide the format.  |

**No control may be named after a member of the form element.** `action`,
`method`, `enctype`, `submit`, `reset`, `elements`, `target`, `name`,
`length`, `noValidate`, `getAttribute` and the rest of that vocabulary are
build errors as `emailName`, `consentName`, or a `hiddenFields` name. The
HTML spec makes a form's controls override the form's own properties
(HTMLFormElement is `[LegacyOverrideBuiltIns]`), so `<input name="action">`
makes `form.action` return that input instead of the URL and
`<input name="submit">` makes `form.submit()` throw — for every script on the
page, not only this one. If your endpoint requires one of these names —
WordPress's `admin-ajax.php` requires `action` — put it in the action URL
instead: `action="/wp-admin/admin-ajax.php?action=my_handler"`. It is read
from the query string on a POST just the same, and no reader data goes in the
URL.

**There is deliberately no `placeholder` prop.** Not "there is one and you
should not use it" — there is none. See Anti-patterns.

**Strings** (conventions §6 — every human-readable string the component
contributes is overridable, with an English default):

| Key                   | Default                                                                            | Where it lives                                            |
| --------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `emailLabel`          | `'Email address'`                                                                  | Served: the field's `<label>`. Empty is a build error.     |
| `emailHint`           | `''`                                                                               | Served: a hint under the field, associated by `aria-describedby`. Empty renders no element. |
| `submit`              | `'Subscribe'` · `'Subscribe to keep reading'` (unlock) · `'Get the report'` (download) | Served: the button's text. Empty is a build error.     |
| `consent`             | `''`                                                                               | Served: the consent checkbox's label. Required (build) whenever a checkbox is rendered. |
| `fineprint`           | `''`                                                                               | Served: the quiet line before the button, and the button's `aria-describedby`. Empty renders no element. |
| `errorEmailMissing`   | `'Enter your email address.'`                                                      | Served **on the field** as `data-blocks-error-missing`.    |
| `errorEmailInvalid`   | `'Enter an email address in the form name@example.com.'`                           | Served on the field as `data-blocks-error-invalid`.        |
| `errorConsentMissing` | `'Tick this box to continue.'`                                                     | Served on the checkbox. Required (build) when `consent="required"`. |
| `submitting`          | `'Sending…'`                                                                       | Runtime: the live region while the request is out.         |
| `success`             | `'Thanks. Check your inbox to confirm.'` · `'Thanks. Your download should start on its own.'` (download) | Runtime: the live region on success.  |
| `failure`             | `'That did not send. Try again in a moment.'`                                      | Runtime: the live region when the endpoint refused.        |
| `offline`             | `'You appear to be offline. Nothing was sent — try again once you are back online.'` | Runtime: the live region when the browser reports no connection. |
| `invalidSummary`      | `'Not sent. There is a problem with one of the fields below.'`                     | Runtime: the **form-level** live-region line when a field is invalid — a different sentence from the field's own message, which focus is about to read. |

The five runtime keys are build errors when emptied under `submit="async"`.

Layering is variant defaults → your overrides, merged one key at a time and
never spread, so an explicit-`undefined` forwarded from a caller's optional
prop cannot clobber a default and ship a button with no text (DECISIONS entry
11). The field messages travel as **document data on the input**, not in the
bundle: a field with no attribute for the failure it hit falls back to the
browser's own localized `validationMessage`, never to English from a script.

## Anatomy

`variant="unlock"` with `unlocked={true}` renders **nothing but the content**
— no element at all. Every other state renders:

```text
blocks-subscribe.blocks-subscribe[.blocks-subscribe--<variant>]   data-blocks-part="subscribe"
│   (attributes: variant, submit-mode, handler?, strings?; runtime adds
│    data-blocks-ready and data-blocks-busy)
├── h2…h6.blocks-subscribe__title             data-blocks-part="subscribe-title"        (id, names the form)
├── p.blocks-subscribe__description           data-blocks-part="subscribe-description"  (with `description`)
├── p.blocks-subscribe__meta                  data-blocks-part="subscribe-meta"         (with `meta`; required for download)
├── form.blocks-subscribe__form               data-blocks-part="subscribe-form"         [data-blocks-subscribe-form]
│   │   action=… method="post" aria-labelledby=<title id>
│   ├── input[type=hidden] × n                                                          (from `hiddenFields`)
│   ├── div.blocks-subscribe__field           data-blocks-part="subscribe-field"
│   │   ├── label.blocks-subscribe__label     data-blocks-part="subscribe-label"        for=<input id>
│   │   ├── input.blocks-subscribe__input     data-blocks-part="subscribe-input"        [data-blocks-subscribe-field]
│   │   │     type="email" autocomplete="email" inputmode="email" required
│   │   │     data-blocks-error=<box id> data-blocks-error-missing=… data-blocks-error-invalid=…
│   │   │     aria-describedby="<hint id?> <box id>"
│   │   ├── p.blocks-subscribe__hint          data-blocks-part="subscribe-hint"         (with strings.emailHint)
│   │   └── p.blocks-subscribe__error[hidden] data-blocks-part="subscribe-error"        [data-blocks-subscribe-error]
│   │       ├── span.blocks-subscribe__error-mark   data-blocks-part="subscribe-error-mark"  (aria-hidden)
│   │       └── span.blocks-subscribe__error-text   data-blocks-part="subscribe-error-text"  [data-blocks-subscribe-error-text]
│   ├── div.blocks-subscribe__consent         data-blocks-part="subscribe-consent"      (with `consent`)
│   │   ├── div.blocks-subscribe__consent-row data-blocks-part="subscribe-consent-row"
│   │   │   ├── input.blocks-subscribe__checkbox    data-blocks-part="subscribe-checkbox"    [data-blocks-subscribe-field]
│   │   │   └── label.blocks-subscribe__consent-label  data-blocks-part="subscribe-consent-label"
│   │   └── p.blocks-subscribe__error[hidden]  (consent="required" only)
│   ├── p.blocks-subscribe__fineprint         data-blocks-part="subscribe-fineprint"    (with strings.fineprint)
│   └── button.blocks-subscribe__submit       data-blocks-part="subscribe-submit"       [data-blocks-subscribe-submit]
│           type="submit" aria-describedby=<fineprint id?>
└── p.blocks-subscribe__status[role=status]   data-blocks-part="subscribe-status"       [data-blocks-subscribe-status]
    │   (runtime adds data-blocks-state="busy|success|error")
    ├── span.blocks-subscribe__status-mark    data-blocks-part="subscribe-status-mark"  (aria-hidden; holds both glyphs)
    │   ├── svg  data-blocks-part="subscribe-status-mark-success"
    │   └── svg  data-blocks-part="subscribe-status-mark-error"
    └── span.blocks-subscribe__status-text    data-blocks-part="subscribe-status-text"  [data-blocks-subscribe-status-text]
```

The `data-blocks-subscribe-*` attributes are the runtime's contract with the
markup — explicit marks, never a guess at structure. An element with no
`[data-blocks-subscribe-form]` descendant is left exactly as served.

The `data-blocks-part` attributes are the THEMER's contract, and the
stylesheet uses the same ones (conventions §5) — the two status glyphs are
shown by `[data-blocks-part="subscribe-status-mark-success"]` and
`…-error`, so a hand-written box that drops those hooks keeps its sentence
and loses its glyph.

The live region ships **empty and in the document**, never created on demand:
a region minted at the moment it first has something to say is one assistive
technology was not watching, and the announcement is lost.

## Theming

Component-local tokens (the per-instance API):

| Token                              | Default                | Description                                                   |
| ---------------------------------- | ---------------------- | --------------------------------------------------------------- |
| `--blocks-subscribe-margin-block`  | `--blocks-space-8`     | Block margins on the root. Collapsing margins mean a larger consumer flow gap still wins. |
| `--blocks-subscribe-padding`       | `--blocks-space-6`     | Padding inside the card.                                        |
| `--blocks-subscribe-bg`            | `--blocks-bg-raised`   | The card's plane. Every text ratio in `subscribe.css` is stated against this **and** against the ground plane, so switching it is safe. |
| `--blocks-subscribe-rule`          | `--blocks-rule-strong` | The card's edge. Non-informational furniture; pinned to `CanvasText` under forced colours. |
| `--blocks-subscribe-radius`        | `--blocks-radius-3`    | The card's corner radius.                                       |
| `--blocks-subscribe-gap`           | `--blocks-space-3`     | Gap between form rows. Tighter than a flat rhythm on purpose: the consent sentence and the fine print are one thought about the same data, and the field is what they qualify. |
| `--blocks-subscribe-submit-gap`    | `--blocks-space-2`     | Extra space above the button, on top of the row gap. A control the reader presses last sits apart from the text that explains it rather than being the fourth item in an even column. |
| `--blocks-subscribe-title-size`    | `--blocks-fs-title`    | Heading size.                                                   |
| `--blocks-subscribe-field-bg`      | `--blocks-bg-ground`   | The input's plane.                                              |
| `--blocks-subscribe-field-rule`    | `--blocks-ink-faint`   | The input's border. **Must clear 3:1 against both planes** (WCAG 1.4.11) — the default is 4.95:1 / 6.94:1 against the card. Not `--blocks-rule-strong`, which measures 1.48:1 / 1.34:1 there and fails. |
| `--blocks-subscribe-field-padding` | `--blocks-space-3`     | Inline padding in the input. The invalid state's border width is compensated against this exact value, so nothing shifts. |
| `--blocks-subscribe-control-size`  | `2.75rem`              | The 44px target floor for the input, the button, and the consent label. Lower it only with the arithmetic in front of you. |
| `--blocks-subscribe-accent`        | `--blocks-accent`      | The submit button's fill and the checkbox's `accent-color`.     |
| `--blocks-subscribe-accent-ink`    | `--blocks-accent-on`   | The submit button's text, and its hover plate.                  |
| `--blocks-subscribe-error-ink`     | `--blocks-ink`         | Error message text.                                             |
| `--blocks-subscribe-error-rule`    | `--blocks-ink`         | The invalid field's edge and the error status rail. Set this to your danger colour if you have one; it must clear 3:1 against the card. |
| `--blocks-subscribe-success-ink`   | `--blocks-ink`         | Success message text.                                           |
| `--blocks-subscribe-success-rule`  | `--blocks-accent`      | The success status rail. 17.93:1 / 14.23:1 against the card by default. |

All figures above are WCAG 2.x relative luminance against the kit's default
palette (light / dark), computed with `packages/specimens/src/colour.ts` rather
than estimated.

**The kit's default palette is achromatic** — every default colour is
`R = G = B` in both themes, because it is shadcn's own default theme and every
value in that theme except `--destructive` has zero chroma. So there is no
danger colour to reach for, and the error state's default ink is full
`--blocks-ink` rather than an invented red (conventions §2 forbids a component
inventing a token). That is not a compromise the states pay for: the error is
carried by the message text, by the alert glyph, by `aria-invalid`, and by the
field's thicker inline-start edge, in that order. Colour is the last channel,
not the first — and here it is not a channel at all, which is why the other
four are load-bearing.

One structural note that follows from the same palette: the field's own plane
(`--blocks-subscribe-field-bg`, `--blocks-bg-ground`) measures 1.00:1 against
the card in light mode and 1.10:1 in dark, since shadcn's light `--background`
and `--card` are both pure white. The field's **border** is therefore the whole
boundary of the input in light mode, which is exactly why
`--blocks-subscribe-field-rule` carries a 3:1 floor and why `--blocks-rule-strong`
is not an acceptable substitute for it.

Every element carries a `data-blocks-part` hook. Example — a brand-coloured
button and a danger-coloured error, safely:

```html
<div class="blocks-accent-scope" style="--blocks-project-accent: #4b00fa">
  <!-- <Subscribe … /> renders here -->
</div>
```

```css
.article [data-blocks-part='subscribe'] {
  --blocks-subscribe-accent: var(--blocks-project-accent-safe);
  --blocks-subscribe-error-rule: var(--brand-danger); /* verify ≥ 3:1 on the card */
}
```

## Accessibility

**What a no-JavaScript reader gets — the whole flow, not a degraded one.**
The heading, the description, the offer's terms, a labelled `type="email"`
field with `required`, the consent checkbox, the fineprint, and a submit
button that POSTs to your endpoint. The browser runs its own constraint
validation (the component never serves `novalidate`) and its own navigation
renders whatever your endpoint answers with. Nothing is hidden that a script
has to reveal. The status region is present and empty, which announces
nothing, which is correct: with no script there is nothing for this document
to say about the outcome, because the outcome is the next page.

**What enhancement adds, and only that.** `novalidate` is set at attach
time — never served — and the platform's transient bubble is replaced with
document text in an element the field already points at. Success and failure
become sayable. For `newsletter`, the submit stops costing the reader their
place in the article. Nothing else changes; no control appears, no control
is renamed, no content is revealed.

**Semantics.** A real `<form action method="post">` named by the heading
through `aria-labelledby` — document text, never an `aria-label` (conventions
§5) — which makes it a form landmark a reader can jump to and past. A real
`<label for>` on a real `type="email"` input carrying `autocomplete="email"`
(WCAG 1.3.5, Identify Input Purpose) and `inputmode="email"`. The optional
consent control is a native checkbox with a real label.

**Errors.** Each field points at its own message box with
`aria-describedby` **from the served HTML**, so the description exists before
there is anything in it and the message announces when it arrives rather than
depending on an attribute added in the same breath as the text. On an invalid
submit the runtime writes the message, sets `aria-invalid="true"`, and moves
focus to the first offending field — so the message is read as that field's
description, and the reader is standing where the fix happens. The message
clears on the next keystroke that makes the field valid.

**Announcements are split by scope, so nothing is said twice.** The field's
message is announced by the focus move. The single polite live region carries
the **form-level** fact instead — `invalidSummary` on a validation failure,
`submitting` while the request is out, and `success` or `failure` when it
lands. Both success and failure reach the live region. Polite rather than
assertive: every sentence answers something the reader just did, with focus
already parked on the control they did it with (the playground's split,
DECISIONS entry 13, reserves `role="alert"` for errors the reader did not
cause).

**A repeated press is answered again, not swallowed.** A live region
announces changes, so writing the same sentence into it twice is silence —
and pressing submit again on a field you have not fixed produces exactly
that: the same form-level sentence, the same field message, and a focus move
to the element that already has focus, i.e. nothing at all. The runtime
therefore empties the region and rewrites the sentence in a later task on
that path, so the second press is a change the region can carry. Idempotent
re-renders still say nothing, which is what the de-duplication is for. (The
support matrix below is unverified, and this is one of the behaviours it
covers: it is written to the platform's rules, not to a screen reader
someone watched.)

**Never colour alone (WCAG 1.4.1), and never a disabled submit.** Every
state is words first: the status sentence, the field message, `aria-invalid`.
Shape is second: a tick or a warning triangle in the status rail, and a
thicker inline-start border on the invalid field — a **width**, not a colour,
which is precisely why it survives forced colours, where the error ink and
the resting ink are the same pixel value. Ink is third. The submit button is
never `disabled`: in flight it takes `aria-disabled="true"`, keeping its
name, its ink, and its tab stop, and the repeat-submit guard lives in the
runtime rather than in the DOM. A disabled button tells a reader nothing
about what to fix — and one disabled at the moment it was pressed with the
keyboard drops focus to `<body>` exactly as the announcement starts.

**Gating is honest.** Gated content is absent from the DOM until the server
renders it. Three reasons this is the only shape shipped, and the doc states
plainly that the alternative is unsupported:

1. **Visually hidden text is not hidden.** It is in the DOM, in Reader mode,
   in the accessibility tree unless further suppressed, in the page source, in
   the clipboard, and in anything that does not run CSS.
2. **It hides from the wrong people first.** A CSS gate stops the reader who
   respects it and does nothing to the one who opens devtools.
3. **It is cloaking.** Serving the full text to a crawler while showing a
   reader an excerpt is a document that differs by audience. Search engines
   have policies about that; so should you.

The consumer owns the server-side step, and it is small: an endpoint that
verifies the subscription and sets a session cookie, and a page that reads
the cookie into `unlocked`. **A fully static site cannot gate anything**, and
this component will not pretend otherwise — with no server in the request
path, `unlocked` is baked at build time and is the same for everybody.

**The unlock variant does not do async submits, and that is a contract rather
than a limitation.** The unlocked page can only come from the server, so an
async submit would succeed and leave the reader on a document that still —
correctly — has nothing to read, with a reload as the only way forward, and
that reload would destroy the announcement telling them it worked. The build
guard refuses `submit="async"` there.

**Keyboard.**

| Key            | Result                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------- |
| `Tab`          | Email field → consent checkbox (when rendered) → submit button. The card itself is not a tab stop; nothing here is a widget with a roving anything. |
| `Shift + Tab`  | The same in reverse.                                                                       |
| `Space`        | Toggles the consent checkbox (the platform's).                                              |
| `Enter`        | In the email field, submits the form (the platform's implicit submission). On the button, presses it. |
| —              | There is **no** key handling in this component. Every one of the above is the browser's, which is the point: a form is one of the places the platform is already right. |

**Target size.** Shown, not assumed. The input: 15px value × 1.5
line-height = 22.5px, + `0.75rem` padding at each end = 24px, + 1px border
at each end = 2px → **48.5px**, above the 44×44 ideal of WCAG 2.5.5 before
the `2.75rem` floor applies. The submit button, by the same arithmetic:
15px label × 1.5 = 22.5px, + `0.75rem` padding at each end = 24px, + 1px
border at each end = 2px → **48.5px** (measured at 49px in the built page),
full width on a narrow screen and content width from 34rem. The button's
border is transparent, and it is counted because it is real layout either
way — it is also the box the forced-colours block repaints in `ButtonText`. The consent
checkbox's native box is 18×18px, under the 24px minimum of 2.5.8 on its own
— so the **label** is the target, given `min-block-size: 2.75rem`, and
clicking a `<label for>` activates its control, so the target is the union of
the two boxes: 44px tall by the width of the card.

**Screen reader behaviour.** Entering the form announces it as a form
landmark named by the heading. The field reads as "Email address, edit,
required", then the hint, then — once there is one — its message. On an
invalid submit, focus lands on the field and the message is read as its
description while the live region carries the form-level sentence. On a
successful async submit the live region says so; the field is cleared and
focus has not moved, because nothing about where the reader is has changed.

**Print.** Nothing is hidden by CSS in the served state and nothing
rearranges on enhancement, so there is almost nothing to restore
(conventions §1.4). Two rules exist: the card does not break across a page,
and the **in-flight** status is hidden — a sheet of paper saying "Sending…"
is a claim about a request that finished, failed, or was abandoned long
before the page reached the printer. Success and failure messages are left
alone: those are true statements, and paper has no live region to announce
them through. A gated block prints exactly what the server rendered — an
unlocked reader prints the article, a locked one prints the offer, and there
is no hidden copy for a print stylesheet to accidentally reveal.

**Forced colours.** Every ink collapses to `CanvasText`; the SVG marks are
stroked with `currentColor` so they follow it without a rule of their own;
the invalid field's thicker edge survives because it is a width. Four
restatements: the card's border and the field's border are pinned to
`CanvasText` (a consumer's `--blocks-subscribe-rule: transparent` is honoured
under forced colours, and once the planes flatten those borders are the only
separation left), the button restates `ButtonFace`/`ButtonText` plus a
`ButtonText` border so it still reads as a button with a boundary, and the
status rails are pinned to `CanvasText` for both states — they are not the
differentiator there and are not asked to be, because the tick, the triangle,
and the sentence in front of them are. No `forced-color-adjust: none`
anywhere.

**Reduced motion.** There is no motion in this component: no spinner, no
transition on a state change, no animated rail. The busy state is the word
"Sending…" — there is no shape that honestly means "waiting" without
animating, and the word is enough. Consequently this component writes no
`prefers-reduced-motion` query at all (conventions §3), which is a verified
property rather than an omission.

**What the build guards enforce.** `assertSubscribe(props)` runs in the
component's frontmatter and throws at build time — naming the prop and
printing the fix — when:

- `action` is missing, empty, a `javascript:`/`data:`/`mailto:`/`tel:` URL, a
  bare fragment, an unparseable absolute URL, or a non-http(s) scheme. The
  scheme comparison is made the way the browser's URL parser makes it, with
  tab, newline, and carriage return removed first, so `java&#9;script:` is
  refused too;
- `method` is anything but `post`;
- `variant`, `submit`, or `consent` is an unknown value;
- `submit="async"` is paired with `variant="unlock"`;
- `handler` is empty, or is paired with `submit="navigate"` (where it would
  never run);
- `heading` is missing or empty; `headingLevel` is outside 2–6; `id` is an
  empty string; `unlocked` is not a boolean;
- `variant="unlock"` has no gated content, or another variant was given
  children (which it would silently drop) or `unlocked={true}` (which it
  would silently ignore);
- `variant="download"` has no `meta`;
- `emailName` is empty, `consentName` is empty or equal to `emailName` while
  a checkbox is rendered, or a hidden field has no name, a non-string value,
  a duplicate name, or a name that collides with a visible control's;
- any control name — `emailName`, `consentName`, or a `hiddenFields` name —
  is a member of the form element (`action`, `method`, `submit`, `reset`,
  `elements`, `getAttribute`, …), which would shadow it on the form object
  for every script on the page. The message names the mechanism and the
  action-URL workaround;
- any of `emailLabel`, `submit`, `errorEmailMissing`, `errorEmailInvalid` is
  emptied — plus `errorConsentMissing` when consent is required, and
  `submitting`, `success`, `failure`, `offline`, `invalidSummary` under
  `submit="async"`.

For hand-written markup, `assertSubscribeMarkup(body, file, format?)` in its
default `"md"` form refuses: **an `<input>` hidden with the visually-hidden
utility class or an inline style — the honeypot shape** (and, with its own
message, one carrying the `hidden` attribute, which is `type="hidden"`'s job
done one CSS declaration away from becoming the real trap); a box with no
`<form data-blocks-subscribe-form>`; a form with no
`action`, or one pointing at a refused scheme or a fragment; a form whose
method is not POST; a box with no `<input type="email">` in its form; an
email field with no `name`, no `autocomplete`, or no `id`; an email field
with no matching `<label for>` (the message names the placeholder if one is
standing in for it); a box with no served `role="status"
data-blocks-subscribe-status` region; and any served `disabled` control
inside the form. With `format: "mdx"` it refuses hand-written subscribe
markup entirely and points at `<Subscribe>`. Every message names the file,
gives a line number where one is meaningful, and prints the fix. Fenced and
inline code are stripped first, so documenting these copy blocks in a post
does not trip the rules.

**The markdown guard is scoped to the subscribe box**, which is the whole
reason it can name what it names: the form, email, and `disabled` checks look
only inside a marked subscribe `<form>` (forms cannot nest, so its range is
exact), and the honeypot and live-region checks only after the first
subscribe root. An unrelated `<form method="get">`, `<button disabled>`, or
`role="status"` elsewhere in the same article is somebody else's markup — it
is never blamed for a failure, and it never stands in for a part your
subscribe box is missing. What the scan still cannot do is tell you *which*
of two boxes in one file is the bare one; it is a scan, not a parse, and each
message says so by naming the file and a line.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## What this component does NOT do

The charter for this component, stated as refusals rather than as omissions.
Each of these is a thing a subscribe box in the wild routinely does, and each
one is absent on purpose.

- **It ships no backend.** No endpoint, no serverless function, no queue, no
  double-opt-in flow, no list. `action` is required precisely because the
  destination is yours and the kit will not invent one.
- **It loads no third-party script, embeds no provider widget, and sets no
  tracking pixel.** In any variant. If you want Mailchimp, ConvertKit,
  Buttondown, or Substack, point `action` at their form endpoint — that is
  what the endpoint is for, and it keeps the reader's browser talking to
  exactly one host you chose.
- **It makes no network request you did not configure.** There is one fetch
  in the entire component: the form's own `action`, with the form's own
  fields, in the form's own encoding, at the moment the reader presses
  submit. No analytics ping, no "warm the endpoint" request on focus, no
  preconnect on hover, no beacon on unload. Until you point it somewhere, the
  component is inert.
- **It runs no identity flow and no payment step.** There is no sign-in, no
  OAuth, no account, no card field, no price. The `unlock` variant knows one
  boolean, which you computed.
- **It does not decide who is subscribed.** `unlocked` is your server's
  answer. The component has no session, reads no cookie, and stores nothing —
  no `localStorage`, no `sessionStorage`, no IndexedDB, no cookie of its own.
- **It does not reveal gated content client-side.** There is no unlock path
  in the runtime, no hidden node to unhide, and no `innerHTML` sink for a
  response body. Content arrives by the server rendering it, or not at all.
- **It ships no honeypot and no CAPTCHA.** Anti-spam is a server-side
  concern (rate limits, a signed nonce in a `hiddenFields` entry, double
  opt-in). See the anti-patterns below for why the client-side version is a
  defect rather than a feature.
- **It does not validate that an address exists.** `type="email"` checks the
  shape. Only a confirmation email checks the address, and sending one is
  your endpoint's job.

## Anti-patterns

- **Do not hide gated content with CSS, `hidden`, a `<template>`, or a
  clipped container.** This is the one the component exists to refuse. Hidden
  text is in the DOM, in the page source, in Reader mode, in the clipboard,
  and in anything that does not run CSS — so the gate stops the reader who
  respects it and nobody else, and serving the full text to a crawler while
  showing a reader an excerpt is cloaking. The honest shape is the server not
  rendering it, and this component gives you no other one.
- **Do not add a honeypot field.** A text input hidden with CSS and a label
  nobody is meant to read is reachable by a screen reader, focusable, and
  autofilled by password managers — so the submissions a honeypot rejects
  skew hard toward readers using assistive technology, and you never find out
  because the rejection happens on your server. There is no arbitrary-field
  API here to build one with, and the markdown-path guard refuses the shape.
  Rate-limit, sign a nonce, or send a confirmation email.
- **Do not use a placeholder as the label.** There is no `placeholder` prop,
  and the reason is not stylistic: the text disappears the moment the reader
  types, so it fails at the exact moment someone is checking what they
  entered; its contrast is a UA default nobody has measured; and several
  engines do not use it as an accessible name at all. The markdown-path guard
  names your placeholder back to you in the error.
- **Do not disable the submit button until the form is valid.** A disabled
  control is out of the tab order, has no state a screen reader can act on,
  and says nothing about what is wrong. It is the most common accessible-form
  defect there is and it is refused at build on the markdown path. Let the
  reader press it and tell them what to fix.
- **Do not name a field after part of the form.** `action`, `method`,
  `submit`, `reset`, `elements`, `getAttribute` and the rest are build errors
  as a control name, because a form's controls override the form's own
  properties: the field wins, and `form.action` stops being a URL for every
  script on the page. Put the value in the action URL's query string instead
  — that is where an endpoint like `admin-ajax.php` reads it from anyway.
- **Do not switch `method` to `get`.** It is refused at build. An address in
  a query string is an address in the reader's history, your access logs,
  every proxy between the two, and the `Referer` header of the next request.
- **Do not rely on `handler` alone.** It is an enhancement over `action` and
  the build will not let you ship without one. A registered callback does not
  exist for a reader whose bundle failed, and that reader is the whole reason
  the served form is the architecture.
- **Do not point `action` at a cross-origin endpoint with `submit="async"`
  unless it sends CORS headers.** The component degrades correctly if you do
  — a network-level failure falls back to submitting the served form, which
  is the navigation the un-enhanced document would have made — but you will
  have paid for a round trip to learn that. Use `submit="navigate"` for a
  provider endpoint you do not control.
- **Do not put the offer's terms only in the button.** "Get the report" is
  not a description of a 34-page PDF. `meta` is required for `download`
  because a reader deciding whether to hand over an address is entitled to
  know what they are getting first.
- **Do not use `variant="unlock"` on a fully static site.** With no server in
  the request path, `unlocked` is baked at build time and is the same for
  every reader — so it either gates nobody or gates everybody, permanently.
- **Do not add a second live region, or make this one assertive.** One
  region, polite, is the whole announcement surface. An assertive region
  interrupts whatever the reader was in the middle of to tell them about
  something they themselves just pressed a button to cause.
