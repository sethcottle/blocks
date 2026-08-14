---
name: narration
title: Narration
description: An article-narration audio player whose served HTML is a working native player under a visible title; the runtime replaces it with a rich card (level meter, spoken-word scrubber, speed cycling) and an intent-gated floating mini control — and only after every replacement is wired.
category: media
a11y_summary: State derived from the media element (never optimistic booleans), one disciplined polite live region, spoken-word slider values, a build-enforced accessible name, and a floating control that appears only after the reader starts playback and scrolls past the card — dismissible, keyboard-holdable, top-layer.
---

## Install

```bash
npx shadcn@latest add @blocks/narration
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/narration/` (`Narration.astro`,
`narration.css`, `guards.ts`) into `src/components/blocks/narration/` and
install the behavior package the skin imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order narration.css relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro — import explicitly where used:

```astro
---
import Narration from "../components/blocks/narration/Narration.astro";
---

<Narration
  src="https://cdn.example.com/audio/my-post.mp3"
  title="This post, read by the author"
  duration="3:55"
/>
```

Everything else is opt-in:

```astro
<Narration
  src="https://cdn.example.com/audio/my-post.mp3"
  title="This post, read by the author"
  duration="12:04"
  badge="AI narrated"
  attribution={{ label: "Narrated with ElevenLabs", href: "https://elevenlabs.io" }}
  persist
  speeds={[0.5, 0.75, 1, 1.25, 1.5, 2]}
  artwork="/images/cover-512.png"
/>
```

Content-collection frontmatter (the source system's all-or-nothing schema,
ported): keep three loose optional fields and narrow them in the template —
a URL without a title, or a title without a URL, fails the build with the
fix printed.

```astro
---
import Narration from "../components/blocks/narration/Narration.astro";
import { narrationFromFrontmatter } from "../components/blocks/narration/guards";

const narration = narrationFromFrontmatter(entry.data, `src/content/posts/${entry.id}.mdx`);
---
{narration && <Narration {...narration} />}
```

Plain `.md` content (no components available) hand-writes the served HTML —
copy this block whole, give the title span a page-unique id, and note the
runtime import below:

```html
<blocks-narration class="blocks-narration" data-blocks-part="narration">
  <div class="blocks-narration__card" data-blocks-part="narration-card">
    <p class="blocks-narration__head" data-blocks-part="narration-head">
      <span class="blocks-narration__title" data-blocks-part="narration-title" id="narration-title-1">
        This post, read by the author
      </span>
      <span class="blocks-narration__duration" data-blocks-part="narration-duration">3:55</span>
    </p>
    <audio
      class="blocks-narration__audio"
      data-blocks-part="narration-audio"
      controls
      preload="metadata"
      src="/audio/my-post.mp3"
      aria-labelledby="narration-title-1"
    >
      <a href="/audio/my-post.mp3">Download the narration audio file</a>
    </audio>
    <p class="blocks-narration__print" data-blocks-part="narration-print">
      Narration audio: /audio/my-post.mp3
    </p>
    <p class="blocks-visually-hidden" data-blocks-part="narration-transcript">
      This audio narrates the article on this page.
    </p>
  </div>
</blocks-narration>
```

The hand-written path cannot bring its own script, so the page template that
renders such markdown adds the runtime once:

```astro
<script>
  import "@blocks-md/core/behaviors/narration";
</script>
```

No JavaScript, script blocked, script still in flight: the reader gets the
served document — a titled native audio player that plays, pauses, and
seeks. The runtime removes the native `controls` attribute only after its
replacement controls are built and wired, and `data-blocks-ready` (the only
attribute the stylesheet hides anything under) is set after that.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — (required) | The audio file: any HTTPS or site-relative URL a browser can stream. Set directly as `<audio src>` — no fetch, no SDK. Blank fails the build. |
| `title` | `string` | — (required) | The player's visible, load-bearing name: labels the served native player, names the enhanced region, titles the lock-screen card, captions the floating control. Blank fails the build — an audio file with no title is an unlabelled control for a screen reader user. |
| `duration` | `string` | `undefined` | Display-only `M:SS` shown until real metadata arrives; the player reads true duration off the media element, so a stale value self-corrects. Malformed values fail the build. |
| `badge` | `string` | `undefined` | Short label above the title ("AI narrated", "Audio version"). **No default** — nothing about how the audio was made is assumed, and no vendor text is baked in. |
| `attribution` | `{ label: string; href: string }` | `undefined` | Credit link rendered as served HTML under the controls, opening in a new tab with a hidden " (opens in a new tab)" note. |
| `persist` | `boolean` | `false` | Opt-in position memory: `localStorage` keyed by the resolved audio URL. Restored only when the saved position is more than 5s from the end; cleared when the narration ends **and** when the reader parks the position back at 0:00 (seeking to the start is a deliberate reset, not a place to resume); every storage access is wrapped (private-mode browsers throw on access). |
| `speeds` | `number[]` | `[0.75, 1, 1.5, 2]` | The speed cycle, in order; playback starts at the element's own 1×. The build guard **fails** a cycle with no value at or below 1 (slower-than-recorded speech is the option processing-disability listeners need most), a cycle with duplicates (the button advances by position, so a duplicate traps it), or values outside `[0.0625, 16]` (the `playbackRate` range engines support — beyond it the pill would throw on click). |
| `artwork` | `string` | `undefined` | Media Session artwork URL for lock screens. The title is sent to the Media Session whenever the API exists, artwork or not. |
| `strings` | `Partial<NarrationStrings>` | English | Overrides for any string below. Serialized onto the element as a JSON attribute, so values are flat `{placeholder}` templates, never functions. |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-narration>` root. |

### The strings surface

Every human-readable string, grouped by where it appears. `{placeholders}`
are substituted by the behavior; overrides should keep the visible value
(the rate, the seconds) inside names that have one, or WCAG 2.5.3 (Label in
Name) breaks for voice-control users.

| Key | Default | Used |
| --- | --- | --- |
| `play` | `Play narration` | Play/pause button name, paused state (card and mini) |
| `pause` | `Pause narration` | Play/pause button name, playing state |
| `scrubber` | `Playback position` | The scrubber's `<label>` |
| `speedValue` | `{rate}x` | Visible speed-pill text |
| `speedButton` | `{rate}x playback speed. Activate for {next}x.` | Speed pill accessible name |
| `speedChanged` | `Playback speed {rate} times normal` | Polite announcement after cycling |
| `skipBackValue` | `-{seconds}s` | Visible skip-back pill text (mini) |
| `skipBack` | `Back {seconds} seconds` | Skip-back accessible name |
| `dismiss` | `Hide floating narration controls` | Mini close button name |
| `miniGroup` | `Narration controls: {title}` | Mini control group name |
| `spaceHint` | `Once the narration has been started, the space bar plays and pauses it from anywhere on the page.` | `aria-describedby` hint on both play buttons |
| `playing` | `Playing` | Announced when sound actually starts |
| `paused` | `Paused` | Announced on a reader-caused pause |
| `ended` | `Narration ended` | Announced at the end (replaces the pause message) |
| `ready` | `The narration is ready.` | Announced when a latched failure clears |
| `playFailed` | `The narration could not be played.` | Announced on a refused `play()` |
| `loadFailed` | `The narration could not be loaded.` | Announced on a media error |
| `failureNote` | `This narration could not be loaded.` | Failure sentence, lead segment |
| `retry` | `Try again` | In-place retry button |
| `failureJoiner` | `or` | Failure sentence, between retry and link |
| `failureLink` | `open the audio file directly` | Direct-link text |
| `failureSuffix` | `.` | Failure sentence, terminal punctuation |
| `hour` / `hours` | `hour` / `hours` | Spoken time units |
| `minute` / `minutes` | `minute` / `minutes` | Spoken time units |
| `second` / `seconds` | `second` / `seconds` | Spoken time units |
| `positionOf` | `{current} of {total}` | `aria-valuetext` shape (values are already spoken words) |
| `transcriptNote` | `This audio narrates the article on this page.` | Served, visually hidden. Pass `""` to remove when the audio is not a reading of the page (WCAG 1.2.1 relationship line) |
| `fallbackLink` | `Download the narration audio file` | Served fallback link inside `<audio>` |
| `printLabel` | `Narration audio:` | Served print-only URL line |
| `newTab` | `' (opens in a new tab)'` | Served hidden suffix inside the attribution link. The leading space is part of the string: it joins a flat accessible name, and without it a reader hears the credit and the note as one word. Same key and same words in every component that announces a new tab |

The spoken time units carry two grammatical numbers only; languages with
richer plural systems should override `positionOf` and the unit words
together to a shape that works for them.

## Anatomy

Served (skin-rendered or hand-written; a complete working player):

```text
blocks-narration                                data-blocks-part="narration"
└── div.blocks-narration__card                  data-blocks-part="narration-card"
    ├── p.blocks-narration__head                data-blocks-part="narration-head"
    │   ├── span.blocks-narration__badge        data-blocks-part="narration-badge"       (optional)
    │   ├── span.blocks-narration__title#id     data-blocks-part="narration-title"       (required, non-empty)
    │   └── span.blocks-narration__duration     data-blocks-part="narration-duration"    (optional)
    ├── audio.blocks-narration__audio[controls][preload=metadata][aria-labelledby=id]
    │   └── a[href=src]                          — fallback for non-audio user agents
    ├── p.blocks-narration__attribution         data-blocks-part="narration-attribution" (optional)
    │   └── a[target=_blank][rel="noopener noreferrer"]
    │       └── span.blocks-narration__new-tab  data-blocks-part="narration-new-tab"     (.blocks-visually-hidden)
    ├── p.blocks-narration__print               data-blocks-part="narration-print"       (print-only URL line)
    └── p.blocks-visually-hidden                data-blocks-part="narration-transcript"  (removable)
```

After enhancement (runtime-built parts marked ✚; the audio element is the
SAME node, `controls` removed, `data-blocks-ready` set on the root, which
becomes `role="region"` named by the title):

```text
blocks-narration[data-blocks-ready][role=region][aria-labelledby=id]
├── div.blocks-narration__card
│   ├── ✚ div.blocks-narration__inner           data-blocks-part="narration-inner"
│   │   ├── ✚ .blocks-narration__lead           data-blocks-part="narration-lead"
│   │   │   ├── ✚ button.blocks-narration__play data-blocks-part="narration-play"   (name: hidden span)
│   │   │   │   └── ✚ .blocks-narration__transport  data-blocks-part="narration-transport"  (aria-hidden morphing glyph)
│   │   │   └── ✚ .blocks-narration__meter      data-blocks-part="narration-meter"  (aria-hidden, 5 bars)
│   │   ├── ✚ .blocks-narration__track          data-blocks-part="narration-track"
│   │   │   ├── ✚ .blocks-narration__track-head data-blocks-part="narration-track-head"
│   │   │   │   ├── p.blocks-narration__head    — the SERVED head, moved, text untouched
│   │   │   │   ├── ✚ .blocks-narration__time   data-blocks-part="narration-time"   (aria-hidden clock)
│   │   │   │   └── ✚ span (visually hidden spoken time)
│   │   │   └── ✚ .blocks-narration__scrub      data-blocks-part="narration-scrub"
│   │   │       ├── ✚ span rail (aria-hidden)    data-blocks-part="narration-scrub-rail"
│   │   │       ├── ✚ span fill (aria-hidden)    data-blocks-part="narration-scrub-fill"
│   │   │       ├── ✚ label (visually hidden)
│   │   │       └── ✚ input[type=range].blocks-narration__scrubber  data-blocks-part="narration-scrubber"
│   │   └── ✚ .blocks-narration__aside          data-blocks-part="narration-aside"
│   │       └── ✚ button.blocks-narration__speed data-blocks-part="narration-speed"
│   ├── audio.blocks-narration__audio            — same node, controls removed (UA hides it)
│   └── (attribution / print / transcript unchanged)
├── ✚ p.blocks-narration__failure[hidden]       data-blocks-part="narration-failure"
│   ├── ✚ button.blocks-narration__retry        data-blocks-part="narration-retry"
│   └── ✚ a.blocks-narration__failure-link      data-blocks-part="narration-failure-link"
├── ✚ p (visually hidden space-shortcut hint)
├── ✚ p (visually hidden aria-live=polite region — the only one)
└── ✚ div.blocks-narration__mini[popover=manual][role=group]  data-blocks-part="narration-mini"
    ├── ✚ span (visually hidden group name)
    ├── ✚ button.blocks-narration__mini-close   data-blocks-part="narration-mini-close"
    ├── ✚ button.blocks-narration__mini-speed   data-blocks-part="narration-mini-speed"
    ├── ✚ button.blocks-narration__mini-skip    data-blocks-part="narration-mini-skip"
    └── ✚ button.blocks-narration__mini-play[title]  data-blocks-part="narration-mini-play"
        ├── ✚ svg ring (aria-hidden)             data-blocks-part="narration-mini-ring"
        │   ├── ✚ circle track                   data-blocks-part="narration-mini-ring-track"
        │   └── ✚ circle fill (pathLength=100)   data-blocks-part="narration-mini-ring-fill"
        └── ✚ .blocks-narration__mini-core       data-blocks-part="narration-mini-core" (morphing glyph)
```

Root state attributes the stylesheet keys on (behavior-owned):
`data-playing` (intent), `data-sounding` (fact — audio audibly moving),
`data-waiting` (derived stall, only after a 400ms reveal delay),
`data-failed`.

On disconnect the behavior restores the served tree — built nodes removed,
head moved back, `controls` restored — so router swaps and element moves
pass through served-complete and re-enhance cleanly.

## Theming

Component-local knobs (set on `blocks-narration` or any ancestor):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-narration-margin-block` | `var(--blocks-space-8)` | Block margin around the component. Collapses with consumer flow margins; set `0` if your flow system owns spacing. |
| `--blocks-narration-mini-z` | `60` | Stack level of the floating control on the no-popover fallback path only (in the top layer, z-index is irrelevant). |
| `--blocks-narration-meter-beat` | `var(--blocks-dur-slower)` | The meter loop's base duration; every band's timing is a multiple. Collapses to `0s` under reduced motion via tokens.css — set it, never raw animation durations. |
| `--blocks-narration-play-optical` | `1px` | Optical nudge on the play triangle. Its bounding box is centred but its mass is not — a triangle's centroid sits 2.33px left of centre in a 16px box — so the glyph is shifted right by part of that difference. Removed automatically in the paused (two-bar) state, which is symmetric. Set `0` to centre the bounding box geometrically instead. |

Runtime-owned custom properties (read-only for themers; written through the
CSSOM, never a style attribute, so hashed-CSP pages keep working):
`--blocks-narration-progress` (played percentage, drives the scrub fill) and
`--blocks-narration-ring-offset` (mini ring `stroke-dashoffset`).

Every themeable element carries `data-blocks-part` (see Anatomy). Style by
part and your rules survive kit refactors:

```css
[data-blocks-part="narration-card"] {
  border-radius: var(--blocks-radius-2);
}

[data-blocks-part="narration-badge"] {
  color: var(--blocks-accent);
}
```

Global tokens consumed: `--blocks-accent` / `--blocks-accent-on` (play disc,
meter live state, scrub fill, progress ring), the ink ramp (`--blocks-ink`,
`-2`, `-dim`, `-faint`), planes (`--blocks-bg-raised`, ground via failure
text), rules (`--blocks-rule`, `--blocks-rule-strong`, `--blocks-hairline`),
`--blocks-font-mono`, spacing/radius/type tokens, and the motion set
(`--blocks-transition-quick|base|snap`, `--blocks-dur-fast|base|slower`,
`--blocks-ease-in-out|linear`, `--blocks-motion-scale`). All colors are
`light-dark()` pairs; every pair used here has its measured contrast ratio
recorded in `narration.css` for both themes.

## Accessibility

**Served semantics.** A visible title (real text, no landmark, no invented
role) naming a native `<audio controls>` via `aria-labelledby`, plus a
visually hidden line stating the transcript relationship (WCAG 1.2.1: the
narration is the article read aloud, and the page is its own transcript —
this line is what says so). The native player brings the platform's own
keyboard and AT support.

**Enhanced semantics.** The root becomes `role="region"` named by the same
visible title — set only after the behavior attaches, so the name can never
outlive what it describes. All control names are document text (visually
hidden spans and a real `<label>`), never `aria-label` (conventions §5).
The clock is `aria-hidden` with a visually hidden spoken-words twin; the
meter is `aria-hidden` (its facts reach AT through the button names, the
live region, and `aria-busy`).

**Honest state.** `playing` (intent — the button's job) and `sounding`
(fact — audio audibly moving) are separate; "waiting" is always derived
from their gap, never stored, and rendered only after a 400ms reveal delay
so warm-cache starts never blink a false loading state. The level meter
animates only while audio is actually audible; its three states differ on
shape AND tone AND motion, so reduced motion (which deletes only the motion
axis, centrally, via tokens) still tells all three apart.

**The live region.** One, polite, and disciplined: suppressed while focus
is inside the player (the operated control's own name change already
speaks); "Playing" only when sound starts (`aria-busy` spans the
request-to-sound gap); rebuffers never re-announce; a pause caused by
another player claiming the page is silent; "Narration ended" replaces the
pause message. Position is never announced — the scrubber owns it through
`aria-valuetext` in spoken words ("2 minutes 14 seconds of 3 minutes 55
seconds"), derived from whole seconds so the attribute patches only when
the spoken value changes.

**Keyboard:**

| Key | Where | Behavior |
| --- | --- | --- |
| `Enter` / `Space` | Play buttons | Native button activation — play/pause. |
| `Space` | Anywhere on the page | Play/pause, **only after the narration has been started once**, and never when something on the keystroke's composed path already answers Space (see the veto below). Documented to AT users via `aria-describedby`. Space is not a character key, so WCAG 2.2 SC 2.1.4 does not require a remapping UI — which is also why J/K/L are deliberately absent. |
| `←` / `→` (and `↓` / `↑`) | Scrubber | Seek 5 seconds. The horizontal pair swaps in a right-to-left player (see **Right-to-left** below); the vertical pair never does. |
| `PageDown` / `PageUp` | Scrubber | Seek 30 seconds (block-axis keys — never swapped). |
| `Home` / `End` | Scrubber | Start / end (native range behavior). |
| `Escape` | Inside the floating control | Dismiss it (until the next explicit play); focus returns to the inline play button without scrolling. |
| `Tab` | Floating control | Close → speed → skip-back → play (DOM, visual, and focus order agree; the escape hatch is the first stop). While any of them holds focus the control stays on screen regardless of scrolling. |

**Right-to-left.** The scrubber is a real `<input type="range">`, so the
platform already mirrors it: the track's start is its right-hand end, the value
grows leftward, and the browser's own arrow mapping follows — measured in
Chrome, an untouched RTL range at 77 answered `ArrowRight` with 76 and three
`ArrowLeft`s with 79. This player intercepts the arrows to upgrade the step
from one percent to five seconds, and because that intercept *replaces* the
range's key handling it makes the same swap: in an RTL player `ArrowLeft` seeks
forward and `ArrowRight` seeks back, matching the fill, which grows leftward
from the right edge. `ArrowUp`/`ArrowDown` and the Page keys are block-axis
keys and are never swapped. The direction is read from the scrubber itself at
the moment of the press, never cached. The floating control's corner is
logical too — it sits at the bottom **inline end**, so it moves to the
bottom-left in an RTL page instead of covering the start of every line.

**The floating control** appears only when playback has started AND the
card has left through the top of the viewport — reader intent, twice over;
it is never shown unprompted. It renders as a `popover="manual"` in the top
layer (out of the tab order and accessibility tree while closed) with a
fixed-position fallback, shows progress on a ring, and is dismissible by
button and by Escape — the dismissal the source component's manual popover
never offered. Its play button carries a `title` tooltip naming the
narration: on a multi-player page the control shows no visible text saying
which player it drives, and the tooltip is the sighted pointer user's
channel for the fact AT users get from the group's label (supplemental to
the hidden-span name, never a substitute). It is never hidden out from
under keyboard focus: dismissal walks focus back to the inline play button,
and a mid-stream failure (which disables that button) walks it to the
failure note's retry button instead — both without scrolling, both before
the control leaves the accessibility tree.

**The Space veto**, in full — the page-wide shortcut stands down whenever
any element on the keystroke's composed path (not just the focused one, so
a focusable wrapper around non-focusable content counts, and a field inside
a shadow root is seen through its host) matches one of:

| Test | Why |
| --- | --- |
| `contentEditable` | Space is a character there. |
| `<a>`, `<audio>`, `<button>`, `<details>`, `<input>`, `<select>`, `<summary>`, `<textarea>`, `<video>` | The element's own activation or transport key. |
| `role` of `button`, `checkbox`, `combobox`, `gridcell`, `link`, `listbox`, `menuitem`, `menuitemcheckbox`, `menuitemradio`, `option`, `radio`, `searchbox`, `slider`, `spinbutton`, `switch`, `tab`, `textbox`, `treeitem` | A component that behaves like a button often is not one. |
| **Focusable (`tabindex >= 0`) and actually scrollable** | Space is the platform's scroll key on a focused scroll container. This is a behavior test, not a role list, on purpose: every focusable scroll container in this kit is `role="group"` — a code fence, a wide table, a product shelf, the carousel filmstrip, the lightbox stage — and `group` cannot be vetoed by name, because this player's own floating control is a `role="group"` wrapper and would veto its own shortcut. It also covers hand-written consumer scrollers, and it stops applying the moment the element has nothing left to scroll. |
| **A modal `<dialog>` the keystroke came from, that does not contain this player** | `showModal()` makes the rest of the page inert; a page-wide shortcut must not act for a region the platform has declared inert. Without this the reader could start a player, open an image in the kit's own lightbox, press Space expecting to pan — and toggle a player behind an inert backdrop that no on-screen control could reach. A player *inside* the open dialog keeps its shortcut. A popover is not a barrier: it leaves the rest of the page live. |

The event is also left alone when it is already `defaultPrevented`, when it
carries Ctrl/Cmd/Alt/Shift, or during IME composition.

**Media Session.** Whenever the API exists, lock screens and hardware keys
get the title (and optional artwork) with play/pause/seekbackward/
seekforward wired to this player; on multi-player pages the OS surface
follows whichever player the reader last started.

**Failure.** Errors announce (bypassing the focus suppression), disable the
transport, and render a recoverable note: in-place "Try again"
(`audio.load()`) first, the direct file link second. `canplay`/`loadeddata`
clear a latched failure automatically; a rejected `play()` is handled with
`AbortError` ignored (an abort just means a pause landed first).

**Build guards** (errors, not warnings — each names the file and prints the
fix): blank `src`; blank `title` ("an audio file with no title is an
unlabelled control for a screen reader user"); malformed `duration`; blank
`badge`/`artwork`; malformed `speeds` — non-empty, every value inside
`[0.0625, 16]` (the `playbackRate` range engines support), no duplicates
(they trap the position-based cycle), and at least one value at or below 1
(sub-1x is the accessibility half of the feature, so its absence fails the
build rather than shipping a fast-only cycle); malformed `attribution`;
and, on the frontmatter path, the all-or-nothing rule — `audioUrl` without
`audioTitle`, or title/duration without a URL. The runtime's attribute
parser mirrors the speeds bounds forgivingly for hand-written pages:
out-of-range input falls back to the default cycle with a console note, and
duplicates are deduped.

**Runtime bail-outs**: a missing audio element, a missing or empty title,
or a missing source URL make the behavior refuse to upgrade — leaving the
served, fully working native player rather than replacing it with an
unnamed imitation.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not set `autoplay` on the audio element.** Unrequested sound is a
  WCAG 1.4.2 failure and a screen-reader user's worst first second on a
  page; the entire component is built around the reader's explicit play
  (which is also what arms the space shortcut and the floating control).
- **Do not remove the served `controls` attribute yourself** (in markup or
  CSS-hide the audio element). Only the runtime may remove it, after its
  replacement controls are wired. Served markup without `controls` is a
  silent player for every reader whose JavaScript never arrives — the exact
  content-deletion bug the architecture exists to prevent.
- **Do not ship a player without a title**, and do not "fix" a missing one
  with `aria-label` on the element. The visible title is the accessible
  name in both states, survives machine translation, and is what the build
  guard enforces.
- **Do not put `aria-label` or `title` attributes on `<blocks-narration>`.**
  The first names a roleless wrapper (ignored or double-announced), the
  second is a browser tooltip. The behavior names the region from the
  visible title.
- **Do not configure `speeds` without a value at or below 1×.** Sub-1x is
  the accessibility half of the feature — listeners with processing
  disabilities need slower-than-recorded speech more than anyone needs 2×.
  The build guard enforces this: a fast-only cycle fails the build with the
  fix printed.
- **Do not bake vendor text into forks of the skin.** `badge` and
  `attribution` exist so "AI narrated" and a vendor credit are the author's
  claim, made per-instance; human-narrated audio is real.
- **Do not suppress or restyle away the focus ring on the scrubber.** The
  source's ancestor once left Firefox with no focus indicator by restoring
  the ring only on a WebKit pseudo-element; the kit draws one ring in
  base.css and this component deliberately adds none of its own.
- **Do not give the meter a waiting state of your own via `animation` or
  colors alone.** Its three states are distinguished on shape+tone+motion
  so that reduced motion and forced colors each lose one axis and keep two;
  a hue-only theme override collapses it to one (WCAG 1.4.1).
- **Do not "improve" the floating control to appear on scroll alone.** Its
  gate is started-AND-scrolled-past — reader intent. An unprompted floating
  player following someone down a page they are reading is noise, and the
  gate is recorded in DECISIONS.md as must-not-undo.
- **Do not announce seeks or restyle the live region into an assertive
  one.** The announcement discipline (one polite region, focus-suppressed,
  sound-gated) is the component's screen-reader UX; more announcements make
  it worse, not more accessible.
