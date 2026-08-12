---
name: embed
title: Embed
description: A consent facade for third-party frames — YouTube, Vimeo, Loom, CodePen, Google Maps, Figma, or any application in an iframe. Ships a self-hosted poster and a real control to the real destination; the provider's frame is built only when the reader asks.
category: media
a11y_summary: The served control reaches the real destination without JavaScript; on activation focus moves to a close control OUTSIDE the frame (never into the keyboard trap), the swap is announced, Escape closes from outside the frame, and a served escape-hatch link plus a plain-language keyboard disclosure survive every failure state.
---

## Install

```bash
npx shadcn@latest add @blocks/embed
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/embed/` (`Embed.astro`, `embed.css`,
`adapters.ts`, `guards.ts`) into `src/components/blocks/embed/` and install
the behavior package the skin imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order the component sheet relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro/MDX — import explicitly where used. One component, one `provider`
prop; the adapters are data plus build-time URL derivation, so you always
pass the link you already have (the share/watch URL), never an embed URL —
the build derives, validates, and refuses unusable input with a corrective
message.

A YouTube video (the served control is a real `<form>` that GETs
`youtube.com/watch`, so it works before and without JavaScript):

```mdx
import Embed from "../components/blocks/embed/Embed.astro";

<Embed
  provider="youtube"
  url="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  title="Hangar 0.4 walkthrough"
  poster="/img/hangar-walkthrough-poster.jpg"
  width={1600}
  height={900}
  caption="Six minutes through the new compose flow."
/>
```

A Figma prototype (the reference application-class adapter — the served
control is the share link itself, because a GET form would drop the
`node-id` and flow params that make it the right prototype):

```mdx
<Embed
  provider="figma"
  url="https://www.figma.com/proto/AbC123/Compose?node-id=1-2&scaling=scale-down"
  title="Compose flow, third revision"
  poster="/img/compose-proto-poster.png"
  width={1600}
  height={1200}
  aspect="4 / 3"
  embedHost="your-site-name"
/>
```

Google Maps — the one adapter that takes two URLs, both from Google's own
Share dialog ("Send a link" as `url`, the iframe src from "Embed a map" as
`embedUrl`; the embed URL's `pb` parameter is opaque to everyone but
Google, so it cannot be derived):

```mdx
<Embed
  provider="maps"
  url="https://maps.app.goo.gl/AbCdEfG"
  title="The venue, Front Street entrance"
  embedUrl="https://www.google.com/maps/embed?pb=!1m18!1m12..."
  poster="/img/venue-map-poster.png"
  width={1600}
  height={900}
/>
```

Anything else — the generic adapter (see “The app-in-an-iframe recipe”
below):

```mdx
<Embed
  provider="iframe"
  providerName="Storybook"
  url="https://storybook.example.com/?path=/story/button"
  embedUrl="https://storybook.example.com/iframe.html?id=button--primary"
  title="Button component, primary variant"
  poster="/img/button-story-poster.png"
  width={1600}
  height={900}
/>
```

Opt-in consent persistence (default **off**; stored client-side only —
per provider for the named adapters, per embedded origin for the generic
`iframe` adapter; closing an embed revokes it; Save-Data and
`prefers-reduced-data` veto every automatic load):

```mdx
<Embed provider="vimeo" url="https://vimeo.com/123456789" title="…" poster="…" width={1600} height={900} persist />
```

No JavaScript, script blocked, script still in flight, bundle failed: the
reader gets the served document — poster, a control that reaches the real
destination (YouTube's is a form GET of `youtube.com/watch`; the link
adapters open the destination in a new tab), the plain-language disclosure,
and the escape link. Nothing about it is degraded, and nothing has been
requested from the provider.

**Astro/MDX is the supported authoring path.** The element upgrades any
conforming markup, but `embed-src` is derived from a parsed URL at build
and the runtime trusts it — a hand-typed derivation the kit cannot check
produces a frame that loads nothing, or the wrong origin. Pages that
cannot render components should link to the destination instead.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `provider` | `"youtube" \| "vimeo" \| "loom" \| "codepen" \| "maps" \| "figma" \| "iframe"` | — (required) | Which adapter derives the frame. An unknown value fails the build with the list. |
| `url` | `string` | — (required) | The share/watch link — the real destination the served control and the escape link reach. Parsed and host-checked at build; wrong-host, non-https, or already-an-embed URLs fail with the fix. |
| `title` | `string` | — (required) | The content's real name. Becomes the iframe `title` (the only accessible name a frame ever gets) and the control's name. Blank fails the build; so does a title that merely names the provider ("Figma"). |
| `poster` | `string` | — (required) | Self-hosted still. A URL on the provider's own hosts (per adapter, plus the derived embed/link hosts) fails the build — a provider-hosted poster is the page-load request the facade exists to prevent. |
| `width` / `height` | `number` | — (required) | Intrinsic pixel dimensions of the poster file. Zero or missing fails the build. |
| `posterAlt` | `string` | `""` | Alt for the poster. Almost always wrong to set: the control already carries the title, so a described poster says it twice. Empty renders `role="presentation"`. |
| `aspect` | `string` | `"16 / 9"` | The frame's shape (`"4 / 3"`, `"9 / 16"`, `"1"`). Parsed and rebuilt — an unparsable ratio fails the build (custom properties are an injection point otherwise). |
| `start` | `number` | `undefined` | **youtube, vimeo only.** Start playback this many seconds in (plain seconds). On other providers it fails the build instead of silently doing nothing. |
| `embedUrl` | `string` | `undefined` | **maps, iframe only.** The frame URL, where it cannot be derived. Required for both of those providers; refused elsewhere. |
| `embedHost` | `string` | `undefined` | **figma only.** The attribution string Figma asks embedders to carry. Config, not a constant; omitted from the URL when unset. |
| `providerName` | `string` | — | **iframe only, required there.** Who serves the frame; fills every `{provider}` slot in the served consent copy. |
| `frameAllow` | `string` | `""` | **iframe only.** The frame's permissions-policy `allow` list. Empty denies every delegated permission; widen deliberately, in writing. Named adapters carry their own fixed lists. |
| `caption` | `string` | `undefined` | Rendered as the figure's `<figcaption>`. |
| `persist` | `boolean` | `false` | Opt-in consent persistence — per provider for the named adapters, per embedded origin for the generic `iframe` adapter. See Privacy. |
| `strings` | `Partial<EmbedStrings>` | English + adapter copy | Overrides for any served or runtime string. See below. |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-embed>` root. |

Strings surface (`EmbedStrings` — every entry overridable via the
`strings` prop, the `strings` JSON attribute, or the element property; flat
`{title}`/`{provider}` templates so grammar survives translation, never
concatenation). Adapters layer provider-flavoured defaults — "Watch
{title} on YouTube", Figma's sharper keyboard disclosure — under your
overrides through the same `mergeEmbedStrings` helper the runtime uses, so
the two can never drift:

| Key | English default (neutral) | Notes |
| --- | --- | --- |
| `openName` | `Open {title} on {provider}` | Served: the control's name **before** enhancement — what it does un-enhanced (reach the destination). Media adapters default to "Watch …". |
| `note` | `Hosted by {provider}. Nothing is requested from {provider} until you load it; once loaded, keyboard behaviour inside the frame is {provider}'s, and the close control and this link stay outside it.` | Served: the plain-language disclosure. Figma, CodePen, and Maps override it with sharper application wording. |
| `escapeLabel` | `Open {title} on {provider}` | Served: the escape-hatch link's visible text. |
| `newTab` | `' (opens in a new tab)'` | Served: visually hidden suffix inside the name of every served link that opens a new tab — the escape link always, and the link-shaped activation control until enhancement (the enhanced control builds the frame in place, so its suffix hides under `[data-blocks-ready]`). The leading space is part of the string: it joins a flat accessible name, and it is the same key, string and whitespace contract as every other component that announces a new tab. |
| `loadName` | `Load {title} on this page` | The control's name **after** the intercept attaches — what it now does. |
| `closeLabel` | `Close {title}` | The runtime-built close control's text label. |
| `loaded` | `{title} loaded. Focus is on its close control, just after the frame.` | Polite status when the poster becomes a frame. "After", because the frame precedes the close control in tab order — it sits one Shift+Tab back (see Keyboard). |
| `closed` | `{title} closed. The poster and its control are back.` | Polite status when the frame is closed. |

## Anatomy

Served (complete without JavaScript; ✚-marked parts are runtime-built —
the frame on activation, the close control beside it):

```text
blocks-embed[provider][embed-src][frame-title]           data-blocks-part="embed"
└── figure.blocks-embed__figure                          data-blocks-part="embed-figure"
    ├── div.blocks-embed__stage                          data-blocks-part="embed-stage"    (aspect box)
    │   ├── img.blocks-embed__poster                     data-blocks-part="embed-poster"
    │   ├── form.blocks-embed__activate                  data-blocks-part="embed-activate" (form adapters)
    │   │   ├── input[type=hidden] ×n
    │   │   └── button.blocks-embed__control             data-blocks-part="embed-control"
    │   │       ├── span.blocks-embed__glyph             data-blocks-part="embed-glyph"    (aria-hidden)
    │   │       └── span.blocks-embed__name              (visually hidden — the control's name)
    │   │   — or —
    │   ├── a.blocks-embed__activate.blocks-embed__control  data-blocks-part="embed-control" (link adapters; target=_blank rel=noopener)
    │   │   └── …glyph + name as above, then span.blocks-embed__new-tab  data-blocks-part="embed-new-tab" (visually hidden " (opens in a new tab)"; hidden once enhanced)
    │   └── ✚ iframe.blocks-embed__frame                 data-blocks-part="embed-frame"    (title from frame-title)
    ├── p.blocks-embed__aside                            data-blocks-part="embed-aside"
    │   ├── ✚ button.blocks-embed__close                 data-blocks-part="embed-close"    (first in the row)
    │   ├── span.blocks-embed__note                      data-blocks-part="embed-note"     (the disclosure)
    │   └── a.blocks-embed__escape                       data-blocks-part="embed-escape"   (the way out, always served)
    │       └── span.blocks-embed__new-tab               data-blocks-part="embed-new-tab"  (visually hidden; true in every state, so never gated)
    ├── p.blocks-embed__status[role=status]              data-blocks-part="embed-status"   (visually hidden live region)
    └── figcaption.blocks-embed__caption                 data-blocks-part="embed-caption"  (only when caption exists)
```

On activation the frame is appended **beside** the facade and the poster
and control hide under `[data-blocks-active]` — hidden, never removed —
which is what lets `@media print` restore the served arrangement by CSS
alone and lets close/restore never lose the served nodes.

Note the part-name asymmetry between the two control shapes:
`data-blocks-part="embed-activate"` exists **only on the form variant's
`<form>`** (the YouTube adapter). The link variant is a single `<a>`
carrying both classes but the one part name `embed-control` — a part value
holds exactly one name (`<component>-<part>`), and splitting the anchor's
would break every exact-match `[data-blocks-part="embed-control"]`
selector. To theme the activation overlay across **both** shapes, target
`embed-control`; `embed-activate` only ever selects the form wrapper.

## Theming

Component-local knobs (set on `blocks-embed` or any ancestor):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-embed-margin-block` | `var(--blocks-space-8)` | Block margin around the component; collapses with consumer flow margins. Set to `0` if your flow system owns spacing. |
| `--blocks-embed-aspect` | `16 / 9` | The stage's aspect ratio. Set per instance by the `aspect` prop; themable for a house default. |
| `--blocks-embed-radius` | `var(--blocks-radius-3)` | Stage corner rounding (the focus ring on the control follows it). |
| `--blocks-embed-glyph-size` | `4rem` | The glyph disc's diameter. Decoration — the whole stage is the target. |

Every themeable element carries a `data-blocks-part` attribute (see
Anatomy). Style by part, not by class — and style the activation overlay
via `embed-control`, which both control shapes carry; `embed-activate`
matches only the form adapters' `<form>` wrapper (see the Anatomy note):

```css
[data-blocks-part="embed"] {
  --blocks-embed-radius: 0;
}

[data-blocks-part="embed-note"] {
  font-style: italic;
}
```

Global tokens consumed: `--blocks-ink` + `--blocks-bg-ground` (the
two-tone glyph disc — a ground fill inside an ink ring, so whichever tone
an unmeasured poster matches, the other separates the control from it;
mutual contrast light 19.80:1 · dark 18.97:1), `--blocks-accent` /
`--blocks-accent-on` (hover/focus fill 17.18:1 light · 14.23:1 dark; escape
link on ground 17.93:1/15.72:1), `--blocks-ink-dim` (disclosure 8.45:1 light
· 10.65:1 dark, AAA), `--blocks-bg-raised` + `--blocks-ink` (close control
19.80:1/17.18:1), `--blocks-rule-strong` (close border — furniture, no
contrast claim), plus spacing/type/radius/motion-composite tokens. All
ratios are WCAG 2.x relative luminance against the kit's default palette,
computed rather than estimated, and restated at the consumption sites in
`embed.css`. Most of these colours bridge a shadcn variable
(`--foreground`, `--primary`, `--primary-foreground`, `--background`,
`--card`), so a page that defines those paints its own palette and owns the
ratios that result.

Two consequences of the kit's neutral default palette, both recorded rather
than patched. The escape link's `--blocks-accent` is close to body ink on the
ground plane, so its **underline is the channel that distinguishes it** and may
not be removed (WCAG 1.4.1). And the hover/focus fill is a value inversion
rather than a hue change — the disc goes from ground-in-an-ink-ring to a solid
accent fill — which is legible in greyscale and is what forced-colors mode
already reduces it to.

## Privacy

The facade is a privacy feature, so here are the specifics. **Before
activation, nothing is requested from any provider**: the poster is
required (at build) to be self-hosted, and there is no preconnect on hover
— an IP address and a TLS handshake handed over by someone who has only
moved a pointer is still a disclosure, so the first press pays a DNS
lookup instead. What loads on activation, per adapter:

| Provider | What loads on activation, from where | Notes |
| --- | --- | --- |
| `youtube` | The player from `www.youtube-nocookie.com` (Google) — several hundred kB of player JavaScript; Google receives the reader's IP, user agent, and referrer policy-limited origin. | "nocookie" defers Google's tracking cookies until playback begins; it narrows what the request does, not who is asked or when — which is why the request still waits for the press. `autoplay=1` is set because activation *is* the press. |
| `vimeo` | The player from `player.vimeo.com`. | `dnt=1` is always set — Vimeo's own Do-Not-Track switch, which disables its session tracking and analytics cookies. |
| `loom` | The player from `www.loom.com/embed/…`. | A share link's `sid` token is carried across (some workspaces require it for playback). |
| `codepen` | The embed from `codepen.io`, opening on the result tab. | **The pen runs its own code**, which can reference anything its author referenced — treat a CodePen embed as executing third-party script from arbitrary origins once activated. |
| `maps` | The map application from `www.google.com/maps/embed`, with tiles and assets from Google hosts (`gstatic.com`, `googleapis.com`). | Google receives IP and coarse viewport data on load. |
| `figma` | The Figma viewer application from `embed.figma.com` — a large application, not a page. | The `embedHost` attribution is appended only when you configure it. |
| `iframe` | Whatever `embedUrl` names. | You are the adapter: write this row's honest equivalent into your page or caption. |

**Consent persistence is off by default.** With `persist`, an explicit
activation stores one bit per *consent scope* (nothing identifying) in
`localStorage` — client-side only, nothing leaves the page — and later
pages upgrade facades in that scope on arrival. For the named adapters the
scope is the provider, which maps 1:1 to an organization: consenting to
one YouTube embed means every persisted YouTube embed. For the generic
`iframe` adapter, "provider" would be the literal string `iframe` for
every generic embed — one bit aliasing arbitrary, unrelated third-party
origins, so that consenting to a persisted Storybook would silently
auto-load a persisted demo from a different origin on another page. The
build therefore scopes the generic adapter's key to the **embedded
origin** (`iframe:https://…`): consent to a generic embed persists only
for other generic embeds framing that same origin. Three
limits, all deliberate: pressing close revokes the stored consent (the
close control is the only revocation UI a reader has); `Save-Data` and
`prefers-reduced-data` veto every automatic load, checked live at the
moment of the check, because remembered consent is not consent to today's
data budget (explicit presses always work); and automatic loads move no
focus and announce nothing, because nothing the reader just did changed.

## Accessibility

**The keyboard-trap mitigation is the default for every provider** — the
generalization this primitive exists for. A cross-origin application (a
prototype, a map, an editor — and in degree, any player) captures Tab and
the arrow keys once focus is inside it, and nothing outside the frame can
give them back: WCAG 2.1.2 is unfixable across that boundary. So the
component does the three things it can, for every adapter:

1. **Focus never moves into the frame.** On activation it goes to the
   runtime-built close control *outside* the frame, first in the aside row
   — the reader is where they were, holding the way out. The frame sits
   just before the close control in the tab order, so entering it is a
   deliberate keypress of the reader's own (Shift+Tab from the close
   control), never a side effect of activation.
2. **Close/restore exists everywhere.** The close control (a real button
   with a real text label — not an icon to guess at while the frame next
   to it holds your keyboard) removes the frame, restores the facade, and
   returns focus to the control that started this. Escape does the same
   while focus is anywhere in the component outside the frame.
3. **The way out is in the HTML.** The escape link and the plain-language
   disclosure ("Hosted by X… keyboard behaviour inside the frame is X's")
   are server-rendered, present in every state including "the runtime
   built a frame and then died".

**Names.** The served control names the content, not the medium ("Watch
Hangar walkthrough on YouTube" — a page with three embeds offers three
titles, not "Play, Play, Play"), as a visually hidden span of document
text (survives machine translation). It is rewritten to "Load {title} on
this page" only after the intercept provably attaches — a control whose
name outlives its behaviour is worse than no enhancement — and the iframe,
when built, carries the same title: the only accessible name a frame ever
gets.

**The swap is announced** (WCAG 4.1.3). A served `role="status"` region
speaks "{title} loaded…" when the poster becomes a frame and "{title}
closed…" on the way back — focus landing on "Close {title}" alone is a
proxy, not an announcement. Polite, because focus is already telling the
reader where they are; and silent on persisted-consent auto-loads, where
nothing the reader just did has changed.

**Modified activation passes through.** Meta/ctrl/shift/alt-click and
non-primary buttons reach the browser (new tab, new window, download —
whatever the reader asked for); the intercept listens for *click*, not the
form's submit event, precisely so a modified Enter keeps its modifiers.

**Keyboard:**

| Key | Behavior |
| --- | --- |
| `Tab` / `Shift+Tab` | Before activation: one tab stop — the whole stage is the control. After activation, focus starts on the close control; forward continues to the escape link, and the frame sits one Shift+Tab back — reachable, never entered automatically. |
| `Enter` (and `Space` on the form adapters' button) | Activate the control. Anchors take Enter only, per the platform — the link adapters' control is a real `<a>`. With modifiers, the browser's own behaviour. |
| `Escape` | Close the frame and return focus to the activation control — while focus is anywhere in the component *outside* the frame. Inside the cross-origin frame it is unreachable, and the disclosure says so in plain language. |

**Build guards** (errors, not warnings — each names the component, the
provider, the offending value, and the fix): unknown provider; blank
title, or a title that names the medium instead of the content; missing or
provider-hosted poster (per-adapter host lists, plus the derived
embed/link hosts — the generic adapter refuses the embedded origin
itself); missing or zero poster dimensions; unusable share URL (wrong
host, non-https, already-an-embed URL, missing id — each with the exact
corrective); a prop the chosen provider does not consume (`start` on a
Figma embed fails instead of silently doing nothing); a missing
`providerName` on the generic adapter (an empty "Hosted by ." discloses
nothing); an unparsable `aspect`.

**Runtime bail-outs**: a missing stage, control, name span, aside, status
region, frame title, or embed-src makes the runtime refuse to enhance,
leaving the served document — a working control to the real destination —
rather than renaming a control to describe behaviour it does not have.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

What happens *inside* the provider's frame — the player's controls, the
prototype's semantics, the map's operability — is the provider's, not
something this component or any consumer of it can guarantee. That
sentence belongs in your docs too, not implied by silence.

## The app-in-an-iframe recipe

For embeds the kit ships no adapter for — Storybook, CodeSandbox, an
internal tool — the `iframe` adapter *is* the recipe. The pattern, so you
can hold your instance against it:

1. **Serve the answer, not the app.** A self-hosted poster (screenshot the
   thing) and a real link to the real destination. If your embed URL and
   human URL differ, pass both — `embedUrl` is what the frame loads, `url`
   is where a person lands.
2. **Name the content.** `title` becomes the frame's only accessible name
   and the control's name. "Button component, primary variant", not
   "Storybook".
3. **Disclose the keyboard model.** `providerName` fills the served
   disclosure: once focus is inside a cross-origin application, Tab and
   the arrows belong to it. The component keeps focus outside until the
   reader chooses, gives them a close control and Escape from outside, and
   ships the link out — but it cannot make the app itself accessible, and
   the disclosure must not pretend otherwise.
4. **Deny permissions by default.** `frameAllow` is empty unless you widen
   it deliberately, in writing, at the call site.
5. **Write the privacy row.** The named adapters' table above tells
   readers what loads, when, from where. Your embed owes the same
   sentence.

## Anti-patterns

- **Do not paste the provider's own embed snippet next to this component**
  (or anywhere). A raw `<iframe src="…">` in the source is a request to
  the provider on first paint for every reader, watched or not, and
  nothing checks that it carries a title. The adapters exist so the link
  you already have is enough.
- **Do not point `poster` at the provider** (`i.ytimg.com`,
  `vimeocdn.com`, a figma.com render). That is the page-load request the
  facade exists to prevent — none of the payload, all of the disclosure.
  The build refuses it; do not proxy around the refusal.
- **Do not title the embed after the medium** ("YouTube", "Figma
  prototype"). The title is the frame's only accessible name and the
  control's name; three embeds would be three identical controls. The
  guard refuses the pure form of this; resist the diluted forms too.
- **Do not "simplify" the close flow by focusing the iframe on
  activation.** Focus-into-frame drops a keyboard reader straight into a
  cross-origin keyboard trap as the direct result of pressing a control
  that said it would load something. Focus goes to the close control;
  entering the frame is always the reader's own keypress.
- **Do not rebuild the escape link or the disclosure in JavaScript.** They
  are served precisely so they exist in the one state where the reader
  most needs them — a runtime that got as far as creating the frame and no
  further.
- **Do not enable `persist` as a default in a template or CMS mapping.**
  It is per-embed, opt-in, and off for a reason: remembered consent
  auto-loads a third-party application at page load for every future
  visit. Also do not "fix" the close control revoking consent — a stored
  preference with no revocation UI is not a privacy feature.
- **Do not swap the form/link control shapes.** YouTube's form-GET works
  because the watch endpoint rebuilds its query from the inputs; a form
  pointed at a Figma share link would drop `node-id` and open the wrong
  frame, and a link where a form is possible costs nothing but is fine —
  the asymmetry is one-directional. The adapter chooses; that choice is
  the adapter API.
- **Do not hand-write the served markup in plain markdown.** `embed-src`
  is derived from a parsed URL at build and trusted by the runtime; a
  hand-typed derivation the kit cannot check produces a frame that loads
  nothing — or the wrong origin.
