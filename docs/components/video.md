---
name: video
title: Video
description: A self-hosted native <video> whose build fails unless captions exist or the file is typed silent with a text equivalent — plus an enforced audio-description path, a reduced-motion-aware demo mode, and a described-version swap. The enforcement is the product; the player is the platform's.
category: media
a11y_summary: Exactly two legal caption states (real captions track or a typed silent claim owing a text equivalent — build failure otherwise, with the claim ffprobe-verified where possible), a mandatory accessible name, no autoplay attribute ever, live reduced-motion standdown for the demo loop, and native controls everywhere a reader can reach them.
---

## Install

```bash
npx shadcn@latest add @blocks/video
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/video/` (`Video.astro`,
`VideoRuntime.astro`, `video.css`, `guards.ts`) into
`src/components/blocks/video/` and install the behavior package the skin
imports:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it fixes the cascade-layer
order the component sheet relies on):

```css
@import "@blocks-md/core/styles/blocks.css";
```

Optional, recommended: have `ffprobe` (ships with ffmpeg) on PATH in the
environment that builds the site. The silent-claim probe uses it when it is
there and skips gracefully when it is not — it is never a dependency.

## Usage

Astro/MDX — import explicitly where used. The common case, a talking video:

```mdx
import Video from "../components/blocks/video/Video.astro";

<Video
  src="/media/checkout-walkthrough.mp4"
  poster="/media/checkout-walkthrough-poster.jpg"
  width={1280}
  height={720}
  label="Checkout flow walkthrough"
  captions="/captions/checkout-walkthrough.vtt"
  noAudioDescription
  caption="The three-step checkout, narrated end to end."
/>
```

`noAudioDescription` is a typed claim that the narration already says
everything the picture shows. When it does not, provide the description
instead — as a timed track, a switchable described cut, or both:

```mdx
<Video
  src="/media/keynote.mp4"
  poster="/media/keynote-poster.jpg"
  width={1920}
  height={1080}
  label="Product keynote"
  captions="/captions/keynote.vtt"
  descriptions="/captions/keynote-descriptions.vtt"
  describedSrc="/media/keynote-described.mp4"
>
  <Fragment slot="transcript">
    <p>The full keynote transcript, with speaker names…</p>
  </Fragment>
</Video>
```

A silent looping interface demo (`demo` requires `silent`; `silent`
requires a text equivalent; the runtime reads `prefers-reduced-motion`
live and never plays against it):

```mdx
<Video
  src="/media/sort-demo.mp4"
  poster="/media/sort-demo-poster.jpg"
  width={1280}
  height={720}
  label="the sorting animation"
  silent
  demo
  toggleLabel="visible"
  caption="Dragging a column header re-sorts the table in place."
/>
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one. The page template must also import the runtime once —
`<script>import "@blocks-md/core/behaviors/video";</script>` — but ONLY
when a page uses `demo` or a described-version link; plain captioned
playback needs no script at all:

```html
<blocks-video class="blocks-video" data-blocks-part="video">
  <figure class="blocks-video__figure">
    <span class="blocks-visually-hidden blocks-video__label" id="demo-label">Checkout flow walkthrough</span>
    <div class="blocks-video__stage">
      <video class="blocks-video__media" src="/media/demo.mp4" poster="/media/demo-poster.jpg"
        width="1280" height="720" preload="none" controls playsinline
        aria-labelledby="demo-label">
        <track kind="captions" src="/captions/demo.vtt" srclang="en" label="English" default />
        <p class="blocks-video__fallback">
          This browser cannot play the video. <a href="/media/demo.mp4">Download the video file</a>
        </p>
      </video>
    </div>
    <figcaption class="blocks-video__caption">The three-step checkout, narrated.</figcaption>
  </figure>
</blocks-video>
```

Wire the hand-written path into your build so a trimmed video refuses to
build (see Accessibility → build guards):

```ts
import { assertVideoMarkup } from '@/components/blocks/video/guards';

// wherever you load content, e.g. per collection entry:
assertVideoMarkup(entry.body, `src/content/posts/${entry.id}.md`);
```

`assertVideoMarkup` enforces the same rules the component enforces from its
props: captions-or-silent (the silent claim is `data-silent` on the
`<video>`, which the component emits for exactly this reason), a labelled
video, no `autoplay`, intrinsic dimensions, a poster, root-relative tracks,
`controls`, and `class="blocks-video"` on the root — `video.css` restates
`[hidden]` at that class's specificity (conventions §1.3 — the guarantee an
author `display` rule can never silently defeat `[hidden]`), so a root
without the class opts out of it. Never write `autoplay`: the guard refuses
it, and the runtime strips it defensively, but by the time the runtime can,
the video has already moved at a reader whose motion preference was never
consulted.

**The one rule this path cannot express.** `noAudioDescription` — the claim
that the existing audio already conveys every important visual detail — has
no spelling in the served markup, so the audio-description obligation is the
one refusal `assertVideoMarkup` cannot complete. A description track and a
described-version link are both visible in the markup and are accepted; a
video that means "no description needed" simply cannot say so here. Where
audio description is the question, use `<Video>`, which can refuse the
omission.

No JavaScript, script blocked, script still in flight: the reader gets a
paused, captioned, labelled video with the platform's own controls — the
correct document, not a degraded one. The demo is the one thing that opts
IN via script, after reading the motion preference; the described-version
control is a real link that navigates to the described file until the
runtime upgrades it into an in-place swap.

## Props

`<Video>`:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — (required) | The video file. Any URL a browser can stream; only text tracks must be same-origin. |
| `poster` | `string` | — (required) | A frame exported from the video. Missing fails the build (empty rectangle until first decode). |
| `width` / `height` | `number` | — (required) | Intrinsic pixel dimensions, not display sizes. Zero or missing fails the build. |
| `label` | `string` | — (required) | The video's accessible name (visually hidden document text + `aria-labelledby`), and the demo toggle's name. Blank fails the build — a caption sits *next to* the element and names nothing. |
| `captions` | `string \| VideoTrack \| VideoTrack[]` | `undefined` | WebVTT captions. Root-relative required (build-guarded — see Accessibility). Exactly one of `captions` / `silent` / `nonSpeechAudio` must hold. |
| `silent` | `boolean` | `false` | The typed claim that the file has no meaningful audio. Requires `caption`, `description`, or a transcript slot (SC 1.2.1). Probed with ffprobe when available. |
| `nonSpeechAudio` | `boolean` | `false` | The typed claim that the file HAS audio and none of it is speech — music, room tone, interface sounds. Requires `caption`, `description`, or a transcript, and that text should name the audio. Excludes `silent` and `captions`. |
| `demo` | `boolean` | `false` | Muted looping interface demo. Requires `silent`; excludes `describedSrc`. Playback is script-opted-in after a **live** `prefers-reduced-motion` read. |
| `toggleLabel` | `"hidden" \| "visible"` | `"hidden"` | The demo toggle's label mode: 44px icon with hidden text + tooltip, or visible text beside the glyph. |
| `caption` | `string` | `undefined` | Visible line under the video. |
| `description` | `string` | `undefined` | Text equivalent for a silent video with no visible caption; visually hidden, wired with `aria-describedby`. |
| `descriptions` | `string \| VideoTrack \| VideoTrack[]` | `undefined` | WebVTT `kind="descriptions"` track(s) — timed audio descriptions for AT that voices them. Same-origin rule as captions. |
| `describedSrc` | `string` | `undefined` | An audio-described cut of the video. Served as a real link to the file; enhanced into an in-place source swap that preserves the playhead. |
| `noAudioDescription` | `boolean` | `false` | The typed claim that the existing audio already conveys every important visual detail. Non-silent videos must have `descriptions`, `describedSrc`, or this claim — build failure otherwise. |
| `probe` | `"auto" \| "off"` | `"auto"` | The silent-claim probe. `"off"` is the documented escape hatch for a genuinely silent muxed audio track. |
| `probeFile` | `string` | `undefined` | Filesystem path to the video for the probe, when the default `public/` mapping cannot find it. |
| `preload` | `"none" \| "metadata"` | `"none"` | `none` is right whenever there is a poster; `metadata` if the duration must be correct before the first press. |
| `strings` | `Partial<VideoStrings>` | English | Overrides for every string (below). |
| `class` | `string` | `undefined` | Extra classes for the `<blocks-video>` root. |

`VideoTrack` (captions and descriptions):

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | `string` | — (required) | The `.vtt` file. Must be root-relative (`/captions/name.vtt`). |
| `srclang` | `string` | `"en"` | BCP 47 language tag. |
| `label` | `string` | `"English"` | What the track selector shows. |
| `default` | `boolean` | first track | Selected on load. A caption track nobody switches on is a caption track nobody reads. |

Strings surface (`VideoStrings` — every entry overridable via the `strings`
prop, the `strings` JSON attribute, or the element property; flat
`{placeholder}` templates, never concatenation):

| Key | English default | Notes |
| --- | --- | --- |
| `demoFallback` | `the demo` | Demo name fallback — used only by hand-written markup with no label span; the skin's `label` is required. |
| `playDemo` | `Play {label}` | The demo toggle while paused. `{label}` is the label span's text, re-read every repaint so machine translation reaches it. |
| `pauseDemo` | `Pause {label}` | The demo toggle while playing. |
| `watchDescribed` | `Watch the audio-described version` | The described control as SERVED — a link that navigates to the file. |
| `switchToDescribed` | `Switch to the audio-described version` | The same control once the intercept is attached (it now swaps in place). |
| `switchToStandard` | `Switch to the standard version` | The control while the described cut is in the player. |
| `describedLoaded` | `Audio-described version loaded.` | Announced politely (`role="status"`) after swapping. |
| `standardLoaded` | `Standard version loaded.` | Announced after swapping back. |
| `fallbackLead` | `This browser cannot play the video.` | Served inside `<video>` before the download link. |
| `fallbackLink` | `Download the video file` | The download link's text. |
| `transcriptSummary` | `Transcript` | The transcript disclosure's `<summary>`. |

## Anatomy

Served (complete without JavaScript; the ✚-marked toggle is runtime-built
and never exists in served markup):

```text
blocks-video[demo?][toggle-label?]                       data-blocks-part="video"
└── figure.blocks-video__figure                          data-blocks-part="video-figure"
    ├── span.blocks-visually-hidden.blocks-video__label      (the accessible name, id target of aria-labelledby)
    ├── div.blocks-video__stage                          data-blocks-part="video-stage"
    │   ├── video.blocks-video__media [controls]         data-blocks-part="video-media"
    │   │   ├── track[kind=captions] ×n
    │   │   ├── track[kind=descriptions] ×n
    │   │   └── p.blocks-video__fallback                 data-blocks-part="video-fallback"
    │   │       └── a[href=src]
    │   └── ✚ button.blocks-video__toggle                data-blocks-part="video-toggle"   (demo mode only)
    │       └── span.blocks-video__toggle-text           data-blocks-part="video-toggle-text" (visible mode)
    ├── p.blocks-video__described                        data-blocks-part="video-described"   (when describedSrc)
    │   ├── a.blocks-video__described-link               data-blocks-part="video-described-link"
    │   └── span.blocks-video__status [role=status]          (served empty; swap announcements)
    ├── p.blocks-visually-hidden [id]                        (when description; aria-describedby target)
    ├── figcaption.blocks-video__caption                 data-blocks-part="video-caption"     (when caption)
    └── details.blocks-video__transcript                 data-blocks-part="video-transcript"  (when transcript slot)
        ├── summary.blocks-video__transcript-summary     data-blocks-part="video-transcript-summary"
        └── div.blocks-video__transcript-body            data-blocks-part="video-transcript-body"
```

The transcript is associated with the video via `aria-details` — by
reference, not by flattening: `aria-describedby` would collapse the
transcript's markup into one name string, while `aria-details` points AT
rich content and leaves it rich.

## Theming

Component-local knobs (set on `blocks-video` or any ancestor):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-video-margin-block` | `var(--blocks-space-8)` | Block margin around the component; collapses with consumer flow margins. Set to `0` if your flow system owns spacing. |
| `--blocks-video-radius` | `var(--blocks-radius-3)` | The player's corner rounding. |

Every themeable element carries a `data-blocks-part` attribute (see
Anatomy). Style by part, not by class:

```css
[data-blocks-part="video-caption"] {
  font-style: italic;
}

[data-blocks-part="video"] {
  --blocks-video-radius: 0;
}
```

Global tokens consumed, with the ratios measured in `video.css` (WCAG 2.x
relative luminance, light · dark, against the kit's default palette): the demo
toggle is `--blocks-ink` on `--blocks-bg-ground` (glyph/text/border 19.80:1 ·
18.97:1 — the two-tone ground-fill-in-ink-ring pair is a contrast decision: on
an unmeasured video frame, whichever tone the frame matches, the other
separates), hover/focus `--blocks-accent-on` on `--blocks-accent` (17.18:1 ·
14.23:1), described link `--blocks-accent` on ground (17.93:1 · 15.72:1,
underlined — never colour alone), caption `--blocks-ink-dim` on ground
(8.45:1 · 10.65:1), fallback text `--blocks-ink-dim` on raised (8.45:1 ·
9.65:1), transcript summary `--blocks-ink-2` on ground (14.55:1 · 14.30:1),
plus spacing/type/radius/motion-composite tokens.

The underline on the described link is now carrying the whole distinction, and
that is not a stylistic preference. The kit's default accent is neutral —
shadcn's `--primary` is near-black on light and near-white on dark — so an
accent-coloured link on the ground plane is very close to body text. WCAG 1.4.1
was always the reason the underline is there; with a monochrome default it is
also the only channel left, so it may not be removed.

Every colour above bridges a shadcn variable except the two middle ink steps,
so these are the ratios of the **defaults the kit ships**. A page that defines
`--foreground`, `--primary`, `--card` or `--background` paints its own palette
and owns the ratios that result.

## Accessibility

**The enforcement system is the product.** The player is deliberately
boring — a native `<video>` with native controls, because those already
work with a screen reader, a switch, a keyboard, and a caption menu — and
the component exists to make the failures that usually ship impossible to
build:

**Exactly three legal caption states** (SC 1.2.2 / 1.2.1), each of which
tells a deaf viewer what the audio contains. A real
`<track kind="captions">`; `silent` — a typed claim that the file has no
meaningful audio; or `nonSpeechAudio` — a typed claim that it HAS audio and
none of it is speech. Both claims REQUIRE a text equivalent (`caption`,
`description`, or a filled transcript slot). No warning tier, only a failed
build, and any two of the three set together contradict and fail.

The third state exists because the first two left a real case with no legal
move: a video carrying a music bed, room tone or interface sounds cannot use
`silent` — that claim is false of the file, and the probe below catches it —
while a caption track for music alone is a track with nothing to say. What
`nonSpeechAudio` does NOT do is end the obligation. A deaf viewer still
cannot tell music they are not missing from dialogue they are, so the text
equivalent is still required and should NAME the audio:
`caption="Ambient music, no speech"` is enough. Prefer a real caption track
whenever one can be written — captions carry non-speech sound too, and
`[gentle music]` says more than a prop does.

The `silent` claim is **probed**: when `ffprobe` is on PATH and the file is on disk, a
`silent` video whose container carries an audio stream fails the build,
with the fix printed (drop the claim and caption it; or strip the track
with `ffmpeg -c copy -an`; or `probe="off"` for genuine digital silence —
the documented escape hatch). Without ffprobe the probe skips silently: it
is best-effort verification, never a dependency.

**A mandatory accessible name.** `label` is required and build-guarded —
the source component let a video with a visible caption build anonymous,
because a `figcaption` is proximate, not programmatic. The name is document
text (visually hidden span + `aria-labelledby`), not `aria-label`, so
machine translation reaches it; the demo toggle re-reads it on every
repaint for the same reason.

**An enforced audio-description path** (SC 1.2.3/1.2.5). A video with
audio must carry `descriptions` (a timed track), `describedSrc` (a
switchable described cut), or the typed claim `noAudioDescription`.
Contradictory combinations fail. The described-version control follows the
kit's facade discipline: served as a real link that navigates to the file,
its name is rewritten ("Watch…" → "Switch to…") only after the intercept
provably attaches; modified activations (meta/ctrl/shift/alt) pass to the
browser, and the href always names the version *not* in the player, so
open-in-new-tab stays truthful. Swaps preserve the playhead and play
state, keep the same caption tracks, and report through a served
`role="status"` region.

**No `autoplay` attribute, ever** — kit-wide and permanent (SC 2.2.2). An
attribute has already started before any preference can be consulted. Demo
playback is opted into by the runtime after reading
`prefers-reduced-motion` — **live**: turning the preference on stands a
looping demo down mid-loop (paused, native controls restored, toggle
removed — exactly the served arrangement), and turning it off restores the
demo without a reload. The runtime also strips a hand-written `autoplay`
at connect, defensively.

**The demo's pause mechanism** (SC 2.2.2): a 44×44px toggle (2.75rem at a
16px root — WCAG 2.5.5's enhanced target, chosen over the 24px floor
because it is a small control over a moving picture), wired **before** the
native controls are removed, named after the demo ("Pause the sorting
animation"), never a bare "Play". `toggleLabel="visible"` renders the name
as visible text beside the glyph. An explicit pause **outranks the
IntersectionObserver**: scrolling away and back never restarts a demo the
reader stopped. The observer owns playback (an `AbortError` from a
pause-overtakes-play race is retried; a genuine refusal — low power, data
saver — restores native controls rather than leaving a dead still).

**Same-origin caption tracks**, build-guarded: a cross-origin text track
is blocked unless the video carries `crossorigin`, which also applies to
the media file and breaks *it* unless the CDN answers CORS — both failure
modes are silent and discovered by readers. Root-relative `.vtt` files
remove the question.

**Keyboard.** Outside demo mode, everything is the platform's native
control surface (play/pause, seek, volume, caption menu — per
browser/OS). In demo mode:

| Key | Behavior |
| --- | --- |
| `Tab` | Reaches the demo toggle (and the described link / transcript summary when present). Focus ring is the kit-wide base.css ring, never suppressed. |
| `Enter` / `Space` on the toggle | Pause / play the demo; the accessible name flips to say what pressing will do next. |
| `Enter` on the described link | Swap to the described cut in place (enhanced) or navigate to the file (served). |
| `Enter` / `Space` on the transcript summary | Native `<details>` disclosure. |

**Screen readers.** The video announces with its `label`; `description`
joins via `aria-describedby`; the transcript is reachable both in document
order and via `aria-details`. Demo state changes are conveyed by the
toggle's own name change; source swaps announce politely through the
served status region ("Audio-described version loaded.").

**Build guards** (errors, not warnings — each names the component, the
offending src, and the fix): missing/blank `label`, `poster`,
`width`/`height`; no captions and no `silent`; `silent` with captions;
`silent` without a text equivalent; a non-root-relative caption or
descriptions track; a non-silent video with no AD path and no
`noAudioDescription`; contradictory AD combinations; `demo` without
`silent`; `demo` with `describedSrc`; a `silent` claim ffprobe can
disprove.

**On the hand-written path**, `assertVideoMarkup(body, file)` refuses the
same set from the served markup — a missing caption track with no
`data-silent`, both together, a `data-silent` video with no text
equivalent, a dangling or absent `aria-labelledby`, a name written as
`aria-label`, missing `width`/`height`/`poster`/`controls`, `autoplay`, a
cross-origin text track, and a root that lost `class="blocks-video"`. Run
it over your content bodies (see Usage); in `"mdx"` mode it refuses
hand-written video markup outright, because MDX passes literal HTML through
as JSX where none of these checks would run. The audio-description
obligation is the one rule it cannot complete — `noAudioDescription` has no
served spelling.

**Runtime bail-outs**: no `<video>`, or demo mode without its stage, makes
the runtime refuse to enhance (and refuse to set `data-blocks-ready`),
leaving the served paused-with-controls document — complete and correct.

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

Note: `kind="descriptions"` track *voicing* varies by AT/browser pairing
(some pairings expose it, some ignore it) — which is exactly why the
described-version swap exists as the second, platform-independent AD path.
WebVTT chapters navigation is deliberately deferred (see ROADMAP).

## Anti-patterns

- **Do not type `silent` to get past the captions error.** It is a claim
  about the file, checked by ffprobe where possible and shipped as a real
  defect where not. If the video has speech, caption it — that is the
  entire component.
- **Do not write an `autoplay` attribute**, in hand-written markup or
  anywhere else. It has already started before any preference can be
  consulted; the demo mode exists precisely so the moving state is opted
  into after the preference is read. The runtime strips the attribute
  defensively, but only after the harm has begun.
- **Do not rely on the caption as the name** (`caption` without `label`
  cannot build). A `figcaption` sits next to the element; AT announces the
  video itself, and an unnamed video in a page with three videos is three
  identical stops.
- **Do not point `captions` at another origin** ("it's on the CDN with the
  video"). The track silently fails to load, or — with `crossorigin` — the
  video does. The guard refuses it; put the few kilobytes of VTT in
  `public/captions/`.
- **Do not claim `noAudioDescription` on content with meaningful silent
  visuals** (charts appearing, UI being clicked without narration). The
  claim means "the soundtrack already says it"; when that is false, a
  blind viewer loses the content and the build has been told it is fine.
- **Do not use `demo` for content with meaning in its audio** — it
  requires `silent` and plays muted. And do not hand a demo a
  `describedSrc`: the described cut exists to be heard, and demo mode
  cannot voice it (the guard refuses both).
- **Do not reveal or restyle `.blocks-video__toggle` from unlayered CSS**
  beyond theming: its two-tone ink-ring/ground-fill pair is what keeps it
  legible over an unmeasured video frame; replacing it with a single tone
  makes it vanish on frames that match.
- **Do not wrap the described-version link's intercept in your own click
  handler.** The runtime's modified-click passthrough and its served-name
  contract ("Watch…" until the intercept attaches) are the guarantees that
  the control never promises what it cannot do.
