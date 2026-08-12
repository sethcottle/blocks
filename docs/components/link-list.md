---
name: link-list
title: Link list
description: Where a thing lives — a list of destinations with the name on the left, the bare host on the right, and the ones worth starting with at the top. The host joins the accessible name instead of being hidden from it, and new tabs are an opt-in that always announces itself. Zero JavaScript.
category: navigation
a11y_summary: Every row is a real <a href> in a role="list" list; the destination host is either read by everyone or rendered for nobody — never shown to sighted readers and hidden from assistive technology; new tabs are off by default (WCAG G200) and, when enabled, carry a visually hidden announcement (G201) and rel="noopener noreferrer" that the build guard refuses to let you drop.
---

## Install

```bash
npx shadcn@latest add @blocks/link-list
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/link-list/` into your project (conventionally
`src/components/blocks/link-list/`) — `LinkList.astro`, `link-list.css`, and
`guards.ts` travel together. The component paints inside
`@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the link list is static content and ships zero
JavaScript.

## Usage

Astro (or MDX with the component available):

```astro
---
import LinkList from '@/components/blocks/link-list/LinkList.astro';
---

<LinkList
  links={[
    { label: 'Chrome Web Store', url: 'https://chromewebstore.google.com/detail/example', primary: true },
    { label: 'Source on GitHub', url: 'https://github.com/example/example' },
    { label: 'Documentation', url: 'https://docs.example.com/getting-started' },
  ]}
/>
```

Rows marked `primary` sort to the top; the sort is stable, so everything else
keeps its author order.

**Naming the list.** Point at the heading you already wrote rather than
inventing hidden text:

```astro
<h2 id="where-it-lives">Where it lives</h2>
<LinkList labelledBy="where-it-lives" links={links} />
```

**Hosts.** `host="show"` (the default) renders the bare hostname beside each
label *and* includes it in the link's accessible name. `host="off"` renders
it for nobody — the right choice when your labels are already hostnames, or
when the hosts are long enough to truncate:

```astro
<LinkList host="off" links={links} />
```

**New tabs.** Off by default. Turn it on for a whole list, or for one row:

```astro
<LinkList newTab links={links} />

<LinkList
  links={[
    { label: 'Read the case study', url: '/work/northwind' },
    { label: 'Live site', url: 'https://northwind.example', newTab: true },
  ]}
/>
```

Every new-tab link gets ` (opens in a new tab)` as visually hidden document
text and `rel="noopener noreferrer"`. Translate the announcement, never
remove it:

```astro
<LinkList newTab links={links} strings={{ newTab: ' (s’ouvre dans un nouvel onglet)' }} />
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one:

```html
<ul class="blocks-link-list" data-blocks-part="link-list" role="list">
  <li class="blocks-link-list__item" data-blocks-part="link-list-item">
    <a class="blocks-link-list__link blocks-link-list__link--primary" data-blocks-part="link-list-link" href="https://chromewebstore.google.com/detail/example"><span class="blocks-link-list__label" data-blocks-part="link-list-label">Chrome Web Store</span> <span class="blocks-link-list__host" data-blocks-part="link-list-host">chromewebstore.google.com</span></a>
  </li>
  <li class="blocks-link-list__item" data-blocks-part="link-list-item">
    <a class="blocks-link-list__link" data-blocks-part="link-list-link" href="https://github.com/example/example" target="_blank" rel="noopener noreferrer"><span class="blocks-link-list__label" data-blocks-part="link-list-label">Source on GitHub</span> <span class="blocks-link-list__host" data-blocks-part="link-list-host">github.com</span><span class="blocks-link-list__new-tab blocks-visually-hidden" data-blocks-part="link-list-new-tab"> (opens in a new tab)</span></a>
  </li>
</ul>
```

Type the host exactly as the URL gives it, without `www.` — the guard compares
the two and refuses a row whose host names a different destination than its
`href`, or whose `href` is relative and so has no destination host to show.

(The single space between the label span and the host span is load-bearing:
they are flex items, so a whitespace-only text node between them generates no
box and nothing moves — but without it the flat accessible name is
"Source on GitHubgithub.com". A box boundary is a line break to most
assistive technology and is not guaranteed to be a word boundary to any of
it.)

Wire the hand-written path into your build so a stripped link list refuses to
build (see Accessibility → build guards):

```ts
import { assertLinkListMarkup } from '@/components/blocks/link-list/guards';

// wherever you load content, e.g. per collection entry:
assertLinkListMarkup(entry.body, `src/content/projects/${entry.id}.md`);

// component-capable content (.mdx) runs the same guard with format "mdx",
// which refuses hand-written link-list markup outright — there the component
// is available, and only the component runs the empty-label and
// refused-scheme rules:
assertLinkListMarkup(entry.body, `src/content/projects/${entry.id}.mdx`, 'mdx');
```

## Props

| Name         | Type                        | Default      | Description                                                     |
| ------------ | --------------------------- | ------------ | ----------------------------------------------------------------- |
| `links`      | `LinkListItem[]`            | — (required) | The rows. An empty array renders nothing at all — no empty `<ul>`, no stray rules. |
| `host`       | `'show' \| 'off'`           | `'show'`     | Whether the destination host is rendered beside each label. `'show'` renders it as text that **also joins the accessible name**; `'off'` renders it for nobody. There is deliberately no third mode, and an unknown value is a build error. |
| `newTab`     | `boolean`                   | `false`      | Opens every row in a new tab unless the row overrides it. Off by default per WCAG G200; see Accessibility. |
| `labelledBy` | `string`                    | —            | The id of an existing **visible** element that names this list — usually the heading above it. An empty string is a build error. |
| `strings`    | `Partial<LinkListStrings>`  | see below    | Overrides for the component's own text.                           |
| `class`      | `string`                    | —            | Extra classes on the root, appended after the component's own.     |

`LinkListItem`:

| Field     | Type      | Default      | Description                                                             |
| --------- | --------- | ------------ | ------------------------------------------------------------------------- |
| `label`   | `string`  | — (required) | What the row says, and the link's accessible name. Name the destination in words. Empty is a build error. |
| `url`     | `string`  | — (required) | Where it goes. Absolute, root-relative, or a fragment. Empty is a build error; `javascript:` and `data:` are refused outright. |
| `primary` | `boolean` | `false`      | Sorts the row to the top and gives it the full ink at medium weight. Order is the channel every reader shares. |
| `newTab`  | `boolean` | list default | Overrides the list's `newTab` for this row only.                          |
| `icon`    | `string`  | `undefined`  | The name of a slot holding a mark for the row's leading edge — a platform glyph beside "Download for macOS". Decoration, rendered `aria-hidden`; the label still carries the meaning. Asking for a slot and leaving it empty, or putting anything focusable in it, is a build error. |

**Strings** (conventions §6 — every human-readable string the component
contributes is overridable, with an English default):

| Key      | Default                      | Description                                                        |
| -------- | ---------------------------- | -------------------------------------------------------------------- |
| `newTab` | `' (opens in a new tab)'`    | Visually hidden text inside any link that opens a new tab. The leading space is part of the string: it joins a flat accessible name. Emptying it while any row opens a new tab is a build error. |

Overrides are merged one key at a time, never spread, so an
explicit-`undefined` forwarded from a caller's optional prop cannot clobber
the default and ship an unannounced new tab (DECISIONS entry 11).

## Anatomy

```text
ul.blocks-link-list[role="list"]              data-blocks-part="link-list"          (aria-labelledby with `labelledBy`)
└── li.blocks-link-list__item                 data-blocks-part="link-list-item"
    └── a.blocks-link-list__link              data-blocks-part="link-list-link"     (+ --primary; target/rel only with newTab)
        ├── span.blocks-link-list__label      data-blocks-part="link-list-label"
        ├── " "                               (explicit text node — keeps the flat accessible name two words)
        ├── span.blocks-link-list__host       data-blocks-part="link-list-host"     (only with host="show" on an http(s) URL)
        └── span.blocks-link-list__new-tab    data-blocks-part="link-list-new-tab"  (only with newTab; .blocks-visually-hidden)
```

`role="list"` is not redundant: the stylesheet removes the markers, and
Safari with VoiceOver drops list semantics from a list that has none — taking
the row count with it.

On the component path the host is **derived from the URL**, never authored, so
it cannot disagree with where the link goes. It is omitted for anything that
is not an http(s) URL, so a `mailto:` or a relative link renders as its label
alone rather than as a label and a confusing hostname.

The hand-written path has no derivation to lean on — the author types the
hostname — so the markup guard reads it back and compares it to the row's
`href`, and a host that names a different destination (or one on a row whose
`href` is relative) is a build error. Since the host joins the accessible
name, a wrong one misnames the destination for *every* reader, not only for
sighted ones.

## Theming

Component-local tokens (the per-instance API):

| Token                                    | Default                        | Description                                                    |
| ---------------------------------------- | ------------------------------ | ---------------------------------------------------------------- |
| `--blocks-link-list-margin-block`        | `--blocks-space-8`             | Block margins on the root. Collapsing margins mean an existing prose flow gap wins where it is larger. |
| `--blocks-link-list-row-padding`         | `--blocks-space-3`             | Block padding inside each row.                                   |
| `--blocks-link-list-row-size`            | `2.75rem`                      | Minimum row height — the 44px target floor. Lower it only with the arithmetic in front of you (see Accessibility). |
| `--blocks-link-list-size`                | `--blocks-fs-small`            | Label type size.                                                 |
| `--blocks-link-list-label-decoration`    | `none`                         | Set to `underline` when the list sits inside running prose, where structure alone no longer distinguishes a link. It applies to the **label span**, not to the row: the host is never underlined, and hover/focus then thicken and recolour the one decoration the label already draws (the thickness step is what keeps that state visible — see Accessibility). |
| `--blocks-link-list-underline-color`     | `--blocks-project-accent-safe` | Colour of the hover/focus underline. Falls through the kit's per-instance brand contract, so setting `--blocks-project-accent` on a `.blocks-accent-scope` ancestor tints it with the lightness pinned into a legible band. |

Every element carries a `data-blocks-part` hook (`link-list`,
`link-list-item`, `link-list-link`, `link-list-label`, `link-list-host`,
`link-list-new-tab`). Example — a project's own brand colour on the
underline, safely:

```html
<div class="blocks-accent-scope" style="--blocks-project-accent: #4b00fa">
  <!-- <LinkList … /> renders here -->
</div>
```

```css
.project-sheet [data-blocks-part='link-list-host'] {
  font-variant-numeric: tabular-nums;
}
```

### The two marks

A leading mark you supply, and a trailing one the component draws on every row
that leaves the page:

```mdx
<LinkList
  links={[
    { label: "Download for macOS", url: "https://example.com/mac", icon: "mac" },
    { label: "Install from the terminal", url: "/docs/cli/", icon: "cli" },
  ]}
>
  <svg slot="mac" viewBox="0 0 24 24" aria-hidden="true">…</svg>
  <svg slot="cli" viewBox="0 0 24 24" aria-hidden="true">…</svg>
</LinkList>
```

The kit ships **no icon set**, and will not: a set is a dependency, and for the
platform glyphs this feature exists to carry it is a trademark question. The
glyph is passed as slotted markup, which is also what keeps it out of the
injection surface — every other style-bound value in this component is parsed
and re-emitted rather than passed through.

The trailing external mark is automatic and derived from the URL by the same
test that decides whether a hostname is shown, so the arrow and the host can
never disagree about whether a row leaves the site. A root-relative row gets
no arrow.

**Both marks are decoration** (`aria-hidden`, contributing no word to the
accessible name), and that is what makes drawing them safe. The fact the arrow
illustrates already reaches assistive technology in text — the host when
`host="show"`, the new-tab announcement when the row opens one. An icon as the
*only* signal that a link leaves the site would be the colour-alone failure in
another medium.

Sizes are knobs: `--blocks-link-list-icon-size` (default `1.35em`) and
`--blocks-link-list-external-size` (default `1.15em`), both in `em` so they
track the row's type.

## Accessibility

**Semantics.** A `<ul role="list">` of `<li>` rows, each holding one real
`<a href>`. No ARIA beyond the restated list role and the optional
`aria-labelledby`, and nothing that only works once a script has run: with
JavaScript disabled this is the same list of working links.

**The host is not hidden from assistive technology, and that is the point of
this port.** The source component wrapped the hostname in
`aria-hidden="true"`, so sighted readers were told the destination host and
screen reader users never heard it. Two things were wrong with that. First,
it is information asymmetry by design — labels usually name the destination,
but "usually" is doing real work in a list where one row says "Documentation"
and the reader wants to know whether that is the vendor's site or a mirror.
Second, the host is **visible text inside the control**, so removing it from
the accessible name puts the link at odds with SC 2.5.3 (Label in Name): what
a speech-input user can see is not what the browser has. The kit therefore
offers exactly two honest states — `host="show"`, where the host is rendered
*and* read, and `host="off"`, where nobody gets it — and the guard refuses a
third.

One asymmetry remains, running the safe direction: a long host truncates
visually with an ellipsis while the full string stays in the DOM for
assistive technology. There is deliberately no `title` attribute restoring
the rest on hover — a hover-only affordance is unreachable by keyboard and by
touch and owes WCAG 1.4.13 besides. A list whose hosts routinely truncate
wants `host="off"` and labels that name the destination.

**New tabs are opt-in.** WCAG's advisory technique G200 reserves new windows
for cases where they help, and the case against a default is concrete: a new
tab silently disables the back button, which is the single most reliable
escape route for readers using screen magnification, switch access, or a
screen reader's history. A kit cannot know that a given link is one of the
cases that earns it, so the default is the platform's own behaviour. When
`newTab` is on, two things are not negotiable and the build enforces both:
the visually hidden announcement (WCAG 3.2.5, technique G201) and
`rel="noopener noreferrer"`, so the opened page cannot navigate the tab it
came from out from under the reader.

**`primary` is order first, emphasis second.** Marked rows sort to the top —
that position is in the DOM, so a screen reader meets them first for the same
reason a sighted reader does. The visual emphasis is two channels, ink *and*
weight (WCAG 1.4.1), and the weight is the one that survives forced colours,
where every ink in the component collapses into the system's link colour. On
the kit's default neutral palette the ink step measures 2.34:1 in light and
1.78:1 in dark between the two rows' colours — a visible tier in light, subtle
in dark, which is why position and weight are the channels the row is built on
rather than the ink.

**Colour is never the only channel on hover or focus.** Both states add an
underline under the label and set it 2px thick. In the default configuration
the underline's *existence* is the cue (rest carries none). With
`--blocks-link-list-label-decoration: underline` — the prose configuration —
an underline is already there at rest, so the thickness is the cue: measured
on the default palette, the rest and hover underline colours are 2.12:1 apart
in light and 1.48:1 in dark, and on a `primary` row 1.10:1 and 1.21:1, which
is the same colour twice. The thickness step is the channel that does not
depend on the palette a consumer brings, and it is the only one left under
forced colours, where both states repaint into one `LinkText`.

**Keyboard.**

| Key           | Result                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------- |
| `Tab`         | Moves to the next row. Every row is exactly one tab stop — the whole row is the link.   |
| `Shift + Tab` | Moves to the previous row.                                                              |
| `Enter`       | Follows the link. Modified activations (`Ctrl`/`Cmd`, middle-click) behave as the browser intends — the component intercepts nothing. |

There is no roving tabindex, no arrow-key handling, and nothing to
re-implement: a list of links is one of the places where the platform is
already right.

**Target size.** Each row is the full width of the list by
`44px` tall, and the floor is stated rather than assumed: 13px label ×
1.5 line-height = 19.5px, plus `0.75rem` padding at each end = 43.5px,
floored to `2.75rem` by `--blocks-link-list-row-size`. That clears the 44×44
ideal of WCAG 2.5.5 and is far above the 24px minimum of 2.5.8. Lowering the
knob is how you break it.

**Screen reader behaviour.** The list announces itself and its length on
entry ("list, 3 items"), which is the count a reader uses to decide whether
to step through it. Each row reads as one link whose name is the label, then
the host, then the new-tab announcement where one applies — "Source on
GitHub github.com, link", or "… github.com (opens in a new tab), link". The
link rotor shows the same names, which is why the label must name a
destination and not just say "here".

**Print.** Nothing is hidden and nothing rearranges, so there is nothing to
restore. Two print rules exist for paper's own failure modes: a row never
breaks across a page, and the full `href` of an **absolute** row is printed on
its own line beneath the label, because paper cannot be clicked and a printed
list of names with no addresses is a list of nothing. Root-relative rows and
fragments print no address at all — `Read the case study (/)` looks like an
address and is not one, and nobody can type it into anything. The visible host
stays where it is — the domain at a glance and the full address including its
path do different jobs — and the address takes its own line so that neither
the label nor the host has to give up room for it.

**Forced colours.** Row rules become `CanvasText` borders (pinned, so a
consumer's `--blocks-rule: transparent` cannot delete the separation between
destinations), the inks collapse into the system's link colour, and the
hover/focus underline is restated in `LinkText` so the affordance survives
the accent being neutralised. Its 2px thickness needs no restatement —
`text-decoration-thickness` is a length, not a colour, so forcing leaves it
alone. No `forced-color-adjust: none` anywhere.

**What the build guards enforce.** `assertLinkList(links, options)` runs in
the component's frontmatter and throws at build time — naming the offending
row by its label and printing the fix — when:

- `label` is missing, empty, or whitespace (a row named by its hostname alone
  tells a reader working through a link rotor nothing);
- `url` is missing or empty (an `<a>` with no href has no link role and no
  tab stop: the row looks clickable and is not);
- `url` starts with `javascript:` — which does nothing at all in a document
  served without scripts, the state this kit's served HTML is contracted to
  work in — or `data:`. The comparison is made the way the browser's URL
  parser makes it, with tab, newline, and carriage return removed first, so
  `java&#9;script:` (which navigates perfectly well) is refused too;
- `host` is anything but `'show'` or `'off'`, with the message stating why
  there is no third mode;
- `labelledBy` is an empty string (`aria-labelledby` pointing at nothing
  leaves the list unnamed, which is what omitting the prop already does);
- any row opens a new tab while `strings.newTab` is empty.

For hand-written markup, `assertLinkListMarkup(body, file, format?)` in its
default `"md"` form refuses a root that is not a `<ul>`, a root missing
`role="list"`, a row that is not an `<li>`, a link that is not an `<a href>`,
a body with fewer label spans than links, a rendered host that does not match
its row's `href` (the check the component gets for free by deriving it), a
`target="_blank"` link with no announcement span, and a `target="_blank"` link
without `rel="noopener"`.
With `format: "mdx"` it instead refuses hand-written link-list markup
entirely and points at `<LinkList>`. Every message names the file, gives a
line number where one is meaningful, and prints the fix. Fenced and inline
code are stripped first, so documenting these copy blocks in a post does not
trip the rules.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## Anti-patterns

- **Do not hide the host from assistive technology.** Adding
  `aria-hidden="true"` back to the host span recreates the exact defect this
  extraction fixed: sighted readers get destination information screen reader
  users never hear, and the accessible name stops containing text that is
  visibly part of the control (SC 2.5.3). If the host is noise, it is noise
  for everyone — use `host="off"`.
- **Do not type a host that is not the one the `href` goes to** (the
  hand-written path — the component derives it and gives you no way to). The
  host is the reader's only check on where a row actually goes, and it is part
  of the accessible name, so a stale or aspirational hostname misnames the
  destination for everyone. The guard refuses it.
- **Do not force `target="_blank"` on every row.** WCAG G200 is advisory
  about *when* a new window helps; it is not advisory about the cost, which
  is a back button that silently stops working. Turn it on per row, for the
  rows that earn it.
- **Do not remove or empty the new-tab announcement** to tidy the accessible
  name. An unannounced new tab is a change of context with no warning (WCAG
  3.2.5). Translate the string instead — that is what it is for. The build
  refuses an empty one.
- **Do not name a row "here", "link", or "read more".** The label *is* the
  accessible name, and a link rotor is a list of names with no surrounding
  sentence to disambiguate them. Name the destination: "Source on GitHub",
  "Chrome Web Store".
- **Do not use `primary` as a status colour.** It is emphasis on a row that
  is already first; it does not mean "recommended", "new", or "deprecated".
  Meaning that a reader has to receive belongs in the label text, where every
  reader gets it (WCAG 1.4.1).
- **Do not point a row at a `javascript:` href, and do not turn a row into a
  button with an `onclick`.** A list of destinations whose rows do not
  navigate is a set of controls wearing links' clothes: no destination in the
  status bar, nothing on middle-click, nothing at all with scripts off. The
  guard refuses the first; the second is on you.
- **Do not put the list's name in a hidden span when a visible heading
  exists.** Point `labelledBy` at the heading. Two names for one region
  eventually disagree, and the visible one is the one a sighted reader is
  actually using.
