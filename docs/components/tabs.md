---
name: tabs
title: Tabs
description: Progressive-enhancement tabs whose served HTML is a run of headed sections; the tablist is built at runtime from the panel headings, so tab/panel wiring bugs are structurally impossible and the no-JS document is complete.
category: navigation
a11y_summary: APG tabs with automatic activation and a roving tabindex, built onto content that is fully readable — headed sections in source order — before and without JavaScript.
---

## Install

```bash
npx shadcn@latest add @blocks/tabs
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/tabs/` (`Tabs.astro`, `Tab.astro`,
`TabsRuntime.astro`, `tabs.css`, `guards.ts`) into
`src/components/blocks/tabs/` and install the behavior package the skin
imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order the component sheet relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro/MDX — import explicitly where used (a tab set is a once-per-page
decision, not a way of writing a paragraph; forgetting the import fails the
build rather than shipping broken):

```mdx
import Tabs from "../components/blocks/tabs/Tabs.astro";
import Tab from "../components/blocks/tabs/Tab.astro";

<Tabs label="Platform">
  <Tab label="iOS">Steps for iOS…</Tab>
  <Tab label="Android">Steps for Android…</Tab>
  <Tab label="Web">Steps for the web app…</Tab>
</Tabs>
```

Plain `.md` content (no components available) hand-writes the same rendered
HTML — copy this block whole rather than trimming an existing one:

```html
<blocks-tabs data-blocks-part="tabs" label="Platform">
  <section class="blocks-tabs__panel" data-blocks-part="tabs-panel">
    <h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">iOS</h3>
    <p>Steps for iOS…</p>
  </section>
  <section class="blocks-tabs__panel" data-blocks-part="tabs-panel">
    <h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Android</h3>
    <p>Steps for Android…</p>
  </section>
</blocks-tabs>
```

The hand-written path cannot bring its own script, so the page template
renders the runtime component when — and only when — the source contains a
tab set. `assertTabsSource` answers that question while also enforcing the
build guards:

```astro
---
import TabsRuntime from "../components/blocks/tabs/TabsRuntime.astro";
import { assertTabsSource } from "../components/blocks/tabs/guards";

const needsTabs = assertTabsSource(entry.body, `src/content/posts/${entry.id}.md`, "md");
---
{needsTabs && <TabsRuntime />}
```

No JavaScript, script blocked, script still in flight, print: the reader gets
the served document — a run of sections, each under its own real heading, all
visible in source order. Nothing is hidden until the runtime has provably
attached (it sets `data-blocks-ready`, the only attribute the stylesheet hides
under).

## Props

`<Tabs>`:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — (required) | The name of the whole set — the QUESTION the tabs are answers to ("Platform", not "iOS, Android, web"). Becomes the tablist's accessible name. Blank fails the build. |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-tabs>` root. |

`<Tab>`:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — (required) | The panel's name in the fewest distinguishing words ("iOS", "Before"). It is the panel's heading without the script and the tab's visible text with it — one string, no second place to drift. Blank fails the build. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `3` | Heading level of the panel's served heading. Match the section the tab set sits in — the outline is the whole of the no-script experience. Out-of-range fails the build. |
| `class` | `string` | `undefined` | Extra classes for the panel `<section>`. |

Strings surface: **empty, by construction.** Every human-readable string in
the upgraded widget comes out of the document itself — tab names are the
panel headings' own text, and the tablist's name is the author's `label`.
There is nothing hardcoded in the behavior for a translator to override
(conventions §6 is satisfied by containing no strings at all); a translated
document produces a translated widget.

## Anatomy

Served (author-written; complete without JavaScript):

```text
blocks-tabs[label]                     data-blocks-part="tabs"
└── section.blocks-tabs__panel         data-blocks-part="tabs-panel"    (2+)
    ├── h2–h6.blocks-tabs__heading     data-blocks-part="tabs-heading"  (first child)
    └── …panel content
```

After enhancement (runtime-built parts marked ✚; `data-blocks-ready` set on
the root):

```text
blocks-tabs[label][data-blocks-ready]            data-blocks-part="tabs"
├── ✚ div.blocks-tabs__list[role=tablist]        data-blocks-part="tabs-list"
│   └── ✚ button.blocks-tabs__tab[role=tab]      data-blocks-part="tabs-tab"   (one per panel)
└── section.blocks-tabs__panel[role=tabpanel]    data-blocks-part="tabs-panel"
    ├── h2–h6.blocks-tabs__heading[hidden]       data-blocks-part="tabs-heading"
    └── …panel content
```

The tablist is built from the panel headings in one pass — `aria-controls`,
`aria-labelledby`, and the ids they point at are generated together, so a tab
and its panel cannot disagree and there is no authoring surface where an id
can be mistyped. Author-written panel `id`s are preserved (shared fragment
links keep working). Hidden panels use `hidden="until-found"`, so find-in-page
still reaches them and reveals the matching tab.

## Theming

Component-local knobs (set on `blocks-tabs` or any ancestor):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-tabs-margin-block` | `var(--blocks-space-8)` | Block margin around the whole set. Collapses with the consumer's own flow margins; set to `0` if your flow system owns spacing. |
| `--blocks-tabs-gap` | `var(--blocks-space-1)` | Gap between tabs in the row. |
| `--blocks-tabs-mark-size` | `2px` | Thickness of the selected tab's underline mark. |
| `--blocks-tabs-flow` | `1.35em` | Vertical rhythm between a panel's children (block-level elements claim `--blocks-space-8` automatically). |

Every themeable element carries a `data-blocks-part` attribute (see Anatomy).
Style by part, not by class, and your rules survive kit refactors:

```css
[data-blocks-part="tabs-tab"] {
  font-size: var(--blocks-fs-small);
  letter-spacing: var(--blocks-tracking-micro);
}

[data-blocks-part="tabs-list"] {
  --blocks-tabs-gap: var(--blocks-space-3);
}
```

Global tokens consumed: `--blocks-ink` (selected/hover text),
`--blocks-ink-dim` (rest text), `--blocks-accent` (selected mark),
`--blocks-rule` + `--blocks-hairline` (row rule), spacing/type/motion tokens.
All colors are `light-dark()` pairs with measured contrast ratios recorded in
`tokens.css` and restated at the consumption site in `tabs.css`.

## Accessibility

**Semantics.** Served: named `<section>`s, each opening with a real heading —
reachable with a screen reader's heading rotor and the H key, listed in the
outline. Enhanced: an APG tabs pattern — `role="tablist"` (named by `label`),
`role="tab"` buttons, `role="tabpanel"` panels named by their tabs via
`aria-labelledby`. Neither state contains an unnamed container. A panel gets
`tabindex="0"` only when nothing inside it is already **in the tab order**
(APG's rule — a panel wrapping a scrollable code fence already has a tab stop,
and a second one in front of it is an empty stop between the tabs and the
content) **and only while it is the shown panel**: the panel stop roves with the selection,
because a `hidden="until-found"` element still generates a box and stays
focusable, so a stop left on a hidden panel would be a zero-height tab stop in
front of content nobody can reach.

**"Is anything inside already in the tab order" is asked live, never cached.**
A panel holds a slab of your document, and whether its contents are reachable
by Tab is not a property of the markup — it is a fact about other components'
work that changes while the reader reads. Two of the kit's own behaviors
rewrite it:
[prose](./prose.md)'s scroll regions remove a code fence's `tabindex` whenever
the fence has nothing left to scroll (a function of viewport, font size and
zoom, so it flips on resize), and [lightbox](./lightbox.md) adds a trigger
`<button>` inside every opted-in figure when it enhances. And the first flip
happens before the reader touches anything: a code fence's scroll region takes
its first measurement on a `ResizeObserver` callback, which runs *after* this
element has finished attaching, so a panel measured as "already focusable" at
attach can be demoted a frame later — leaving the panel every reader sees first
with no stop and nothing focusable in it.

So the question is asked at every write, and a `MutationObserver` over the
panels re-asks it whenever their contents or their focus-relevant attributes
change (`tabindex`, `href`, `contenteditable`, `controls`). Nothing you render
inside a panel needs to announce itself — a framework island, a client-side
filter, a third-party widget: the stop follows. Mutation records are delivered
in one batch per microtask, and the runtime writes the attribute only when the
value actually changes, so a neighbor that rewrites an attribute every scroll
frame costs one bail-early query and no DOM write.

**`tabindex="-1"` does not count**, and that distinction is load-bearing rather
than pedantic: a negative tabindex means *focusable by script, deliberately out
of the tab sequence*. [table-of-contents](./table-of-contents.md) stamps one on
every heading it spies, anywhere in the document, so a TOC row pointing into a
tab panel would otherwise make that panel believe it held something reachable
and withdraw its own stop — leaving no way into it at all. The runtime asks the
platform (`HTMLElement.tabIndex >= 0`) rather than matching the attribute.

A panel that arrives with its own `tabindex` in the served HTML keeps it: the
Astro skin emits none, so one in the markup is your answer, not the runtime's.

**Activation is automatic**: arrows move focus and selection in the same step.
Every panel is already in the document, so APG's "display instantly" condition
is met literally; and because selection and focus are one fact, a single
writer (`select()`) updates `aria-selected`, the tabs' roving tabindex, the
panels' roving tabindex, and `hidden` together — the classic two-tab-stops
drift bug cannot occur.

**Keyboard:**

| Key | Behavior |
| --- | --- |
| `Tab` / `Shift+Tab` | Enters/leaves the tab row (one stop — roving tabindex), then moves into the visible panel's content. |
| `ArrowRight` / `ArrowLeft` | Move to the tab on the right/left, wrapping at the ends, and show its panel. In a right-to-left row the two swap (see **Right-to-left** below). |
| `Home` / `End` | First / last tab in the sequence — the same tabs in either writing direction (page scroll suppressed only for handled keys). |
| `Enter` / `Space` | Native button click — a no-op, since the focused tab is already selected. |
| `ArrowUp` / `ArrowDown` | Deliberately untouched: the row is horizontal, and swallowing vertical keys would stop page scrolling from inside an article. |

**Right-to-left.** The arrows name a place on the screen, so they swap: in a
row laid out right-to-left, `ArrowRight` moves to the *previous* tab and
`ArrowLeft` to the next, which is APG's rule for a horizontal tablist and the
mapping the platform already uses for every inline control it owns. `Home` and
`End` do **not** swap — they mean first and last in the sequence, which is
reading order in both directions, so `Home` is the rightmost tab in an RTL row.
The direction is read from the tab row's own computed style at the moment of
the keypress, never cached and never taken from the document, so a set inside a
quoted passage in the other direction gets its own answer. Verified in Chrome
on a `dir="rtl"` fixture: with tabs painted at x = 294 / 203 / 136 (iOS,
Android, Web), a real `ArrowRight` press on *Android* moved focus and selection
to *iOS* at x = 294 — the tab to the right. Nothing else in the widget is
direction-sensitive: the row, the selected-tab underline and the panels are
laid out with logical properties and mirror on their own.

**Screen-reader behavior.** On arrival at the row: the tablist's name (the
question), then the focused tab with its selected state and position. Arrowing
announces each tab as it is selected; nothing else announces — there is no
live region, because the panel is simply shown and read in place.

**Find-in-page.** Hidden panels are `hidden="until-found"`: a Ctrl/Cmd-F match
inside a hidden panel fires `beforematch`, and the runtime selects that tab so
the widget state agrees with what the browser revealed. Focus is not moved —
the reader is mid-search. Panel headings stay plainly `hidden` because their
text lives on verbatim in the visible tabs.

**Build guards** (errors, not warnings — each names the file and prints the
fix): blank `Tabs.label` or `Tab.label`; `Tab.headingLevel` outside 2–6; nested
tab sets (two roving tab orders); raw `<blocks-tabs>` markup in `.mdx` (the
components cannot be written wrong, so there they are the only way); `<Tab>`
outside `<Tabs>`; fewer than two tabs/panels per set; a hand-written panel
missing its heading.

**Runtime bail-outs**: fewer than two panels, a blank set label, or any panel
whose heading has no text make the runtime refuse to upgrade — leaving the
served, fully readable document rather than building a picker with an unnamed
button or a tab wired to nothing.

**Support matrix** (do not claim support until a human has verified the named
pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

Note: `hidden="until-found"` degrades to boolean `hidden` in engines that have
not shipped it (no `beforematch`, panels simply `display: none`) — everything
else is unaffected.

## Anti-patterns

- **Do not set `display` on `.blocks-tabs__panel` in your own (unlayered)
  CSS.** The UA hides panels via `[hidden]` at (0,1,0); the kit restates it at
  class specificity inside its layer, but your unlayered rule beats every
  layered one by the cascade contract — a tidy `display: block` shows all
  panels at once, forever, with no error anywhere.
- **Do not nest a tab set inside a tab panel.** Two rows of tabs means two
  roving tab orders on one screen and no way to tell which row the arrow keys
  belong to. The build guard refuses it; use a disclosure for the second
  level.
- **Do not pre-hide panels** (author CSS, `hidden` in served HTML, or
  `@media (scripting: enabled)`). Any reader whose bundle never arrives — CSP,
  dropped request, broken extension, none of which is "JavaScript disabled" —
  has had two thirds of the article deleted with nothing to bring it back. The
  one-frame flash of stacked sections is the cost of never deleting content;
  the only hiding the kit does is gated on `data-blocks-ready`.
- **Do not replace the panel heading with a `<p>` or `<div>` that looks like
  one.** The heading is the source of the tab's name and the whole of the
  no-script outline. Without it the runtime refuses to build the picker, and
  the served document has an unlabelled block in a run of labelled ones.
- **Do not write the label as the answers** (`label="iOS and Android"`). It is
  the question ("Platform") — a screen reader announces it before the tabs, so
  the answers-as-name gets read out twice and explains nothing.
- **Do not put `aria-label` on the `<blocks-tabs>` root.** It names a wrapper
  with no role — some screen readers ignore it, others announce it over the
  panel's own content. The `label` attribute is data for the runtime, which
  places it on the `role="tablist"` element where it belongs.
- **Do not switch to manual activation "for consistency"** with a carousel.
  Manual activation makes focused-tab and selected-tab two facts that drift by
  design; it earns its cost only when selection triggers an announcement or an
  expensive load. Nothing here announces and every panel is already in the
  document.
- **Do not ship one tab.** One tab is not a smaller choice — it is a button
  that cannot be moved off, and with the script blocked, a heading in a box.
  The build guard refuses it; fold single blocks away with a disclosure
  instead.
