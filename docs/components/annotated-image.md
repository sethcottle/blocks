---
name: annotated-image
title: Annotated Image
description: A screenshot with numbered callout discs that are a spatial index into a real ordered list of annotations below the image — the list is the published content, the discs point into the picture, and the whole association works with zero JavaScript.
category: media
a11y_summary: Annotations are a real ordered list in reading order (never tooltips or aria-labels); markers are fragment links with short hidden-text names and the note as their description by reference, working end-to-end — scroll, focus, highlight — before and without JavaScript.
---

## Install

```bash
npx shadcn@latest add @blocks/annotated-image
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/annotated-image/` (`AnnotatedImage.astro`,
`AnnotatedImageRuntime.astro`, `annotated-image.css`, `guards.ts`) into
`src/components/blocks/annotated-image/` and install the behavior package the
skin imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order the component sheet relies on, and ships the `.blocks-visually-hidden`
utility the markers' names use):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro/MDX — import explicitly where used (it brings a stylesheet and a client
script; forgetting the import fails the build rather than shipping broken):

```mdx
import AnnotatedImage from "../components/blocks/annotated-image/AnnotatedImage.astro";

<AnnotatedImage
  src="/images/compose-window.png"
  alt="The compose window: a text area over a toolbar of attachment, warning, and language controls."
  width={1472}
  height={984}
  id="compose"
  caption="The compose window, annotated."
  notes={[
    { x: 12, y: 8, body: "The character counter turns amber at 280." },
    { x: 46, y: 62, body: "Attachments preview inline before upload." },
    { x: 88, y: 91 },
  ]}
>
  <Fragment slot="note-3">
    Interaction settings are stored per post via <code>threadgate</code> —
    see <a href="/docs/threadgates">the threadgate reference</a>.
  </Fragment>
</AnnotatedImage>
```

A note's content comes from exactly one place: a plain-text `body`, or — for
notes that need `<code>`, `<em>`, or links — the matching named slot
(`note-1`, `note-2`, … in reading order). Supplying both, or neither, fails
the build. Rich content is possible because of the naming contract (below):
the note is the marker's *description* by reference, never its flattened
name.

Plain `.md` content (no components available) hand-writes the same rendered
HTML — copy this block whole rather than trimming an existing one:

```html
<figure class="blocks-annotated-image" data-blocks-part="annotated-image">
  <blocks-annotated-image>
    <div class="blocks-annotated-image__frame" data-blocks-part="annotated-image-frame">
      <img
        class="blocks-annotated-image__media"
        data-blocks-part="annotated-image-media"
        src="/images/compose-window.png"
        alt="The compose window: a text area over a toolbar of controls."
        width="1472" height="984" loading="lazy" decoding="async"
      />
      <ul class="blocks-annotated-image__markers" data-blocks-part="annotated-image-markers" role="list" aria-label="Annotations on the image">
        <li class="blocks-annotated-image__pin" data-blocks-part="annotated-image-pin" style="--blocks-annotated-x: 12%; --blocks-annotated-y: 8%">
          <a class="blocks-annotated-image__marker" data-blocks-part="annotated-image-marker" href="#compose-note-1" aria-describedby="compose-note-1">
            <span class="blocks-annotated-image__digit" data-blocks-part="annotated-image-digit" aria-hidden="true">1</span>
            <span class="blocks-visually-hidden">Annotation 1</span>
          </a>
        </li>
      </ul>
    </div>
    <ol class="blocks-annotated-image__notes" data-blocks-part="annotated-image-notes">
      <li class="blocks-annotated-image__note" data-blocks-part="annotated-image-note" id="compose-note-1" tabindex="-1">
        The character counter turns amber at 280.
      </li>
    </ol>
  </blocks-annotated-image>
  <figcaption class="blocks-annotated-image__caption" data-blocks-part="annotated-image-caption">
    The compose window, annotated.
  </figcaption>
</figure>
```

This is exactly what the Astro skin renders, and all of it is part of the
copyable contract: the `figure.blocks-annotated-image` wrapper is what
carries the figure's flow margin (`--blocks-annotated-margin-block`), and
the `data-blocks-part` attributes are the documented theming route (below) —
a hand-written instance without them is invisible to every part-based rule
on your site. The `<figcaption>` is the one optional line. (The stylesheet's
`[hidden]` restatement is scoped to `blocks-annotated-image` as well as the
figure class, so it holds even if the wrapper is dropped — but the margin
does not.)

The hand-written path cannot bring its own script, so the page template
renders the runtime component when — and only when — the source contains an
annotated image. `assertAnnotatedSource` answers that question while also
enforcing every build guard:

```astro
---
import AnnotatedImageRuntime from "../components/blocks/annotated-image/AnnotatedImageRuntime.astro";
import { assertAnnotatedSource } from "../components/blocks/annotated-image/guards";

const needsAnnotations = assertAnnotatedSource(entry.body, `src/content/posts/${entry.id}.md`, "md");
---
{needsAnnotations && <AnnotatedImageRuntime />}
```

On `.mdx` pages, call it with `"mdx"` — there it refuses hand-written markup
outright and catches the one defect an instance cannot see in itself: two
`<AnnotatedImage>`s on one page sharing an `id`.

No JavaScript, script blocked, script still in flight: the reader gets the
whole component. Nothing is hidden that a script must reveal — the image, the
numbered fragment links, and the complete list are all served, following a
marker scrolls to its note *and* moves focus to it (the note's
`tabindex="-1"` is what makes the browser do both), and `:target` highlights
the note it landed on. The runtime adds only the reverse highlight and
history-preserving clicks, and gates its CSS on `data-blocks-ready`.

## Props

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — (required) | The image URL. |
| `alt` | `string` | — (required) | Describes the whole image. The annotations are additional to it, never a replacement; blank fails the build, and there is deliberately no decorative escape — an image worth five numbered callouts is not decorative. |
| `width` | `number` | — (required) | Intrinsic pixel width (not a display size). Missing or non-positive fails the build — the reserved box is what keeps the markers pinned to a stable frame. |
| `height` | `number` | — (required) | Intrinsic pixel height. Same rules as `width`. |
| `id` | `string` | — (required) | Stem of every fragment id (`id="compose"` → `#compose-note-1`). Must be unique per page; must contain a letter or digit. |
| `notes` | `Annotation[]` | — (required) | The callouts in reading order: `{ x, y, body? }` with `x`/`y` as percentages 0–100 of the image (from its left/top — physical, so RTL pages do not move markers off their pixels). Empty array, out-of-range coordinates, or a note with neither `body` nor slot fails the build. |
| `caption` | `string` | `undefined` | Optional `<figcaption>` for the whole figure. |
| `priority` | `boolean` | `false` | Above-the-fold loading (`loading="eager"`, `fetchpriority="high"`). Correct for at most one image per page. |
| `strings` | `Partial<AnnotatedImageStrings>` | English | Overrides for the two served strings (below). |
| `class` | `string` | `undefined` | Extra classes for the `<figure>` root. |

Strings surface — these are the component's **only** strings, and both are
served document text rendered by the skin; the behavior itself contains none
(conventions §6 is satisfied in the behavior by construction, like tabs — a
translated document produces a translated widget):

| Key | Default | Where it lands |
| --- | --- | --- |
| `markerName` | `"Annotation {number}"` | Each marker's visually hidden accessible name; `{number}` is the 1-based position (a template, so translators control word order). Blank, or missing `{number}`, fails the build. |
| `markerListLabel` | `"Annotations on the image"` | `aria-label` of the marker layer. Blank fails the build. |

**The naming contract** (the reason notes may be rich): the marker's
accessible *name* is the short served string — name by value; the note's full
content reaches assistive technology as the marker's *description*, via
`aria-describedby` pointing at the note's id — description by reference. One
copy of the text, in the list, where the content belongs; the link announces
"Annotation 3" plus the note as its description, instead of a paragraph-long
link name. Because nothing flattens the note into a name, notes carry
`<code>`, `<em>`, and working links as real content. The visible digit is
document text hidden with `aria-hidden` — it only means something next to the
picture — and the guards force it to agree with the marker's position, so it
cannot drift from the `<ol>`'s own numbering.

## Anatomy

```text
figure.blocks-annotated-image                      data-blocks-part="annotated-image"
├── blocks-annotated-image                         (custom element; runtime sets data-blocks-ready)
│   ├── div.blocks-annotated-image__frame          data-blocks-part="annotated-image-frame"
│   │   ├── img.blocks-annotated-image__media      data-blocks-part="annotated-image-media"
│   │   └── ul.blocks-annotated-image__markers     data-blocks-part="annotated-image-markers"  [role=list]
│   │       └── li.blocks-annotated-image__pin     data-blocks-part="annotated-image-pin"      (one per note; --blocks-annotated-x/-y inline)
│   │           └── a.blocks-annotated-image__marker   data-blocks-part="annotated-image-marker"  [href=#note-id, aria-describedby=note-id]
│   │               ├── span.blocks-annotated-image__digit   data-blocks-part="annotated-image-digit"  [aria-hidden]
│   │               └── span.blocks-visually-hidden          ("Annotation N")
│   └── ol.blocks-annotated-image__notes           data-blocks-part="annotated-image-notes"
│       └── li.blocks-annotated-image__note        data-blocks-part="annotated-image-note"     [id, tabindex=-1]
└── figcaption.blocks-annotated-image__caption     data-blocks-part="annotated-image-caption"  (optional)
```

The runtime builds nothing: enhancement only attaches listeners and writes
two attributes (`data-current` on a pin, `aria-current="true"` on a note —
the note, because "current" is a claim about which annotation is being
read). Marker N and note N share one generated id, produced in a single pass
so they cannot disagree.

## Theming

Component-local knobs (set on the figure or any ancestor; the `-x`/`-y` pair
is per-pin, set inline):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-annotated-x` / `--blocks-annotated-y` | — (required, per pin) | The annotated point, as percentages of the image from its left/top edge. Validated 0–100 at build time. |
| `--blocks-annotated-size` | `2rem` | Disc diameter (32px at a 16px root — clears the 24px minimum of WCAG 2.5.8; scales with the reader's text size). Deliberately below the kit's usual 36px floor, a recorded deviation: a disc big enough to cover the detail it points at is a different failure, and the full-width list items are the equivalent large route to every annotation. Raise it (e.g. `2.25rem`) if your images have room. |
| `--blocks-annotated-ring` | `2px` | Disc ring weight at rest; the highlight doubles it (the non-color state channel). |
| `--blocks-annotated-margin-block` | `var(--blocks-space-8)` | Block margin around the figure. Collapses with consumer flow margins; set to `0` if your flow system owns spacing. |
| `--blocks-annotated-notes-measure` | `var(--blocks-measure-caption)` | Width cap on the note list and caption (they span the image, not the reading measure). |

Every themeable element carries a `data-blocks-part` attribute (see Anatomy).
Style by part, not by class, and your rules survive kit refactors:

```css
[data-blocks-part="annotated-image-marker"] {
  --blocks-annotated-size: 2.25rem;
}

[data-blocks-part="annotated-image-note"] {
  font-size: var(--blocks-fs-body);
}
```

Global tokens consumed: `--blocks-ink` / `--blocks-bg-ground` (the two-tone
disc — the far ends of the theme's own scale, so the disc survives any
screenshot), `--blocks-accent` / `--blocks-accent-on` (highlight fill),
`--blocks-ink-dim` / `--blocks-ink-faint` (notes, ordinals, caption),
`--blocks-bg-raised` (plane behind transparent screenshots),
`--blocks-measure-caption`, spacing/type/motion tokens. Every pair's measured
WCAG ratio (light / dark, against the kit's default palette) is recorded at the
consumption site in `annotated-image.css` — disc digit 19.80:1 / 18.97:1,
highlight digit 17.18:1 / 14.23:1, notes 8.45:1 / 10.65:1, ordinals 4.95:1 /
7.66:1, accent rail 17.93:1 / 15.72:1 against ground.

The kit's default accent is neutral (it bridges shadcn's `--primary`, which is
near-black on light and near-white on dark), so **the doubled ring weight is
what tells a highlighted marker from a resting one** — the fill is a value
change, not a hue change, and a reader who cannot resolve the two tones has the
shape. Nothing may sit on the accent fill except `--blocks-accent-on`:
`--blocks-ink` on `--blocks-accent` measures 1.10:1 light / 1.21:1 dark, which
is why the disc's ring stays `--blocks-ink` through the highlight rather than
being promoted onto the fill.

These are the ratios of the **defaults the kit ships**; `--blocks-ink`,
`--blocks-accent`, `--blocks-accent-on`, `--blocks-ink-faint` and the two
planes all bridge shadcn variables, so a page that defines those owns the
ratios that result.

## Accessibility

**Semantics.** The list is the content: a real `<ol>` in reading order, after
the image, so a screen reader user reads the alt text and then every
annotation as ordinary text with no dependence on position. The markers are
fragment links in a named `role="list"` layer (`role` restated because the
stylesheet removes bullets and Safari drops list semantics with them). Each
marker is named "Annotation N" by a visually hidden span — real document
text, which survives machine translation — and described by its note via
`aria-describedby`. The digit is `aria-hidden`. `aria-current="true"` marks
the note being read, on the note rather than the marker, and only after the
runtime has attached (`data-blocks-ready` gates every stylesheet state the
runtime owns; the served `:target` highlight needs no gate because the
browser owns it).

**Keyboard:**

| Key | Behavior |
| --- | --- |
| `Tab` / `Shift+Tab` | Moves through the markers in reading order (each is a link), then through any links inside the notes. Focusing either end of the association lights the other end. |
| `Enter` on a marker | Follows the link: scrolls to the note and moves focus to it (works without JavaScript; with it, the history entry is suppressed so Back still leaves the page). Modified clicks — `Cmd`/`Ctrl`/`Shift`/`Alt` — are left entirely to the browser: a marker is a real link, and open-in-new-tab keeps working. |
| — | The notes themselves are `tabindex="-1"`: focusable as link targets, never tab stops. No arrow-key model exists or is needed — this is content, not a composite widget. |

**Pointer and touch.** Hovering a note lights its marker; hovering a marker
lights its note (the reverse direction is the one thing no selector can
express). The highlight is sticky — it survives the pointer leaving, because
the point of lighting a marker is to look at the picture. On coarse pointers
`pointerover` is a transient artifact of the tap, so the tap itself is the
gesture: tapping a note toggles its highlight; tapping a marker navigates to
its note (a marker is a link — navigation, never a toggle) and leaves the
sticky highlight as the touch-visible coupling. Taps on links inside a note
belong to the link.

**Right-to-left.** The markers do **not** mirror, and that is the point: `x`
and `y` index pixels in a picture, and the picture does not mirror either. The
one physical `left` in the kit's component CSS lives here for exactly this
reason — a logical `inset-inline-start` would move every disc to the wrong side
of an RTL page while the screenshot stayed put. Verified in Chrome on a
`dir="rtl"` fixture: pins authored at 83.7 %, 11 %, 92 %, 33.8 % and 11 %
measured 83.7 %, 11.0 %, 92.0 %, 33.8 % and 11.0 % from the frame's left edge —
identical to the LTR page. The centring `translate: -50%` is symmetric and
needs no direction of its own. Everything the component wraps around the
picture — the notes list, its ordinals, the highlight rail, the caption — is
logical and mirrors normally, so an RTL page gets a mirrored *layout* around an
unmirrored *photograph*, which is the correct pair.

**States have two channels** (WCAG 1.4.1): the marker highlight is an accent
fill *and* a doubled ring weight; the note highlight is an accent rail
(shape) *and* an ink step. Under reduced motion the disc's decorative growth
resolves to `scale(1)` through `--blocks-motion-scale` — no query in the
component (conventions §3) — and the color + ring-weight pair remains. Under
forced colors the fill and rail are restated as `SelectedItem` (explicit
system colors are exempt from forcing) and the ring-weight change survives
natively. The focus ring is base.css's, never suppressed — on notes it draws
*in addition to* the rail, which is an identification cue, not a focus
substitute.

**Below 34rem** the markers are removed (they would cover the details they
point at); the list — the actual content — is untouched and steps up to body
size. Print gets the served arrangement: image, discs, complete list, with
the sticky highlight (reader state, not content) cleared.

**Build guards** (errors, not warnings — each names the file and prints the
fix): missing/blank alt (no decorative escape); missing intrinsic
dimensions; unusable `id` stem; empty `notes`; a note with neither `body`
nor slot, or with both; coordinates outside 0–100; blank `markerName` /
missing `{number}` / blank `markerListLabel`; and on the hand-written path
additionally: marker/note/pin count mismatches, a marker layer missing
`role="list"` or a non-blank `aria-label`, marker N not linking to note
N, missing `aria-describedby`, missing or wrong digits, missing hidden
names, missing `tabindex="-1"`, duplicate ids document-wide, unusable pin
positions. In `.mdx`, hand-written markup is refused outright and duplicate
`id` props across instances are caught — compared by the *rendered* id stem
(lowercased, punctuation stripped), so `id="compose"` and `id="Compose!"`
collide, because their fragment ids do.

**Runtime bail-outs**: zero pins, or a pin/note count mismatch, make the
runtime refuse to attach — leaving the served fragment links working, which
is the correct failure.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not put the annotations in tooltips, `title` attributes, or
  `aria-label`s on the markers.** That demotes the published content to
  hover-only metadata: unreachable on touch, unread in reading order, gone in
  print. The list is the content; the discs are an index into it.
- **Do not use the note text as the marker's name** (`aria-labelledby` at the
  note, or copying it into `aria-label`). A paragraph-long link name is the
  flattening this component's naming contract exists to end — and it is what
  forces notes back to plain text. Name by value ("Annotation 3"), describe
  by reference (`aria-describedby`).
- **Do not position markers in pixels.** The frame is fluid; a marker pinned
  at 340px is correct at exactly one viewport width. The build guard refuses
  non-percentage positions.
- **Do not hand a decorative image annotations.** There is no
  `alt=""`/decorative escape, on purpose: an image worth numbered callouts is
  content, and the notes mean nothing to a reader who has not been told what
  they are looking at.
- **Do not drop `tabindex="-1"` from a note.** A fragment link moves focus as
  well as the viewport only when its target can hold focus; without it,
  following a marker scrolls the list into view and strands the keyboard
  reader's focus back in the picture.
- **Do not reuse an `id` stem on one page.** Both instances would emit the
  same fragment ids, and every marker in the second silently points at the
  first one's notes. The source guard catches it; give each image its own
  stem.
- **Do not "fix" the marker digits with your own visible numbering** (CSS
  counters on the notes, `list-style: none` plus hand-written ordinals). The
  `<ol>`'s native numbering and the guarded digits agree by construction;
  a second numbering system is a second thing to drift, and `list-style:
  none` drops list semantics in Safari.
- **If your site underlines all links with an unlayered rule** (`main a {
  text-decoration: underline }`), scope it away from the discs — e.g.
  `main a:not([data-blocks-part="annotated-image-marker"])`. Unlayered
  consumer CSS beats the kit's layered `text-decoration: none` by the
  cascade contract, and an underlined digit on a photograph is the wrong
  treatment for a number that is not prose.
- **Do not expect hover alone to carry the coupling.** Keyboard focus and
  touch taps drive the same highlight; if you restyle the states, keep all
  three routes and both channels (fill + ring weight, rail + ink step) —
  color alone fails WCAG 1.4.1 and vanishes under forced colors.
