# Assistive-technology testing

Claims are table stakes; evidence is the differentiator. This document is the
programme behind every support matrix in `docs/components/` — what is checked
by machine, what can only be checked by a person, and the exact script that
person runs so two testers on two dates produce comparable results.

Started 2026-08-12.

---

## The two layers, and why the split is not negotiable

**Layer 1 — the computed accessibility tree.** A screen reader does not read
the DOM. It reads the tree the browser engine computes from it: roles resolved
through the HTML-AAM mappings, names through the accname algorithm, states from
ARIA and from each element's own semantics. Every claim this kit makes about
what something "announces as" is a claim about that tree, and it is fully
mechanisable.

This layer is `packages/a11y`. It runs headless Chrome over the BUILT
playground, drives components into the states their docs make claims about,
and reads the tree back through the Chrome DevTools Protocol. It is a blocking
step in `.github/workflows/ci.yml`.

```bash
pnpm --filter @blocks-md/playground build
python3 -m http.server 8123 --directory apps/playground/dist &   # or any static server on :8123
pnpm --filter @blocks-md/a11y run audit                          # `run` matters: `pnpm --filter … audit` is pnpm's own command
```

The audit needs a Chrome. `puppeteer-core` ships none, and the harness looks
in puppeteer's cache before the system install, so the reproducible one is
`npx @puppeteer/browsers install chrome@stable --path "$HOME/.cache/puppeteer"`
— which is what CI installs.

**Layer 2 — what a screen reader actually says.** Layer 1 is *necessary* and
not *sufficient*, and this document must never be read as claiming otherwise.
A correct tree can still be narrated badly: a live region that interrupts
something the user was mid-way through, a reading order that is right in the
DOM and wrong in the virtual buffer, a mode switch that swallows a key. Two
engines can compute the same tree and two screen readers can say different
things about it.

Layer 2 needs a person. **A support matrix cell stays "not yet verified" until
a human has run the named pairing** (AGENTS.md), and no amount of green in
layer 1 changes that.

### What layer 1 does not cover

- **Chrome only.** The roadmap's first-priority pairing is NVDA with Firefox,
  whose tree Gecko computes independently. Names and roles are specified
  (accname, HTML-AAM) and largely agree; where they do not, the harness is
  silent.
- **No narration.** Nothing here observes speech, order, verbosity, or
  interruption.
- **No modes.** Browse versus focus mode, the virtual cursor, and the
  quick-navigation keys are all screen-reader constructs above the tree.
- **No touch.** VoiceOver on iOS and TalkBack use rotors and swipe gestures
  that no headless run reproduces.

---

## Findings from the layer-1 passes (2026-08-12, extended 2026-08-14)

**48 of 48 claims hold, across 26 of 26 components**, as of 2026-08-14.
Coverage is asserted against `docs/components/*.md`, so a component added
without a check fails the run — a suite that only reports on what it happens
to cover is how something ships unaudited with everything green. The count
moves as components change: it was 47 until `product-card` stopped printing
its own disclosure (DECISIONS 27), which made a checked claim false, failed
the suite on the first run afterwards, and was replaced by two — the link's
accessible name, and a `count: 0` proving no card prints a disclosure at all.
Treat any number written here as the reading on its date and re-run for
today's.

Six components are driven through a state transition rather than read at rest
— disclosure, tabs, carousel, before/after, the lightbox and the table of
contents — because the rest state of a state machine is the half that already
works. Every state was where its doc said it would be, including the ones easy
to get half-right: tabs moving `aria-selected` OFF the old tab, the carousel
re-enabling *Previous* after leaving the first slide, before/after's
`aria-valuetext` tracking the seam, and the TOC writing exactly one
`aria-current="location"` — never two — once a section is in view. The rest,
the embed façade among them, make claims about their served state and are
checked there.

**Every check that failed was the check's fault, not a component's** — with
one later exception, a browser's (`aria-valuetext`, below). That is worth
recording, because it is the failure mode of an audit like this:

- The annotated-image marker was asserted as a `button`. It is a `link`, on
  purpose — "navigation, never a toggle". An expectation invented from what a
  control looks like will contradict a component that chose its semantics
  deliberately, and the harness cannot tell those two apart. **Write checks
  from the doc's `a11y_summary`, not from the source and not from a
  screenshot.**
- A re-enabled control was asserted as `disabled: false`. Chrome reports no
  `disabled` property at all on an enabled control, so the assertion has to be
  "absent" — the harness grew a `null` for it.
- `:first-of-type` was read as "the first one on the page". It matches every
  element that is first of its type among *its own* siblings, so a
  call-to-action check counted the controls of all nine cards at once.

### A real bug in the harness itself: `ignored` is not `hidden`

The first version reported any node Chrome marked `ignored` as "a screen
reader cannot reach it". That is wrong, and it flagged correct markup —
including a plain `<p>` — as broken.

Chrome marks ordinary containers as ignored with the reason `uninteresting`,
meaning only that it minted no separate accessibility object for them. Their
text still reaches a screen reader through `StaticText` children. Genuine
unreachability has a different set of reasons: `ariaHiddenElement`,
`ariaHiddenSubtree`, `notRendered`, `notVisible`, `presentationalRole`,
`inertElement`, `inertSubtree`.

The harness now separates the two, and only the second set is reported as
hidden. Any earlier reading of a dump that called something "IGNORED" should
be re-read with that correction in mind.

### A structural blind spot: `aria-current`

**No CDP call serialises it** — not `queryAXTree`, not `getPartialAXTree`, not
`getFullAXTree`. Verified against a control page: an `<a aria-current="page">`
comes back with `focusable` and `url` and nothing else, while `aria-pressed`
on a button beside it comes back fine.

Chrome computes it correctly and screen readers announce it; the tree channel
simply cannot see it. Claims that rest on it — breadcrumbs' current page, the
table of contents' current row — are therefore checked as **markup**, through
a separate assertion channel, and every such check says so in its own text. A
green run there proves the attribute is authored, not that the engine exposed
it. The exposure half belongs to layer 2.

A third channel came out of the same claim: a **count**. "Exactly one row is
marked current" exists to prevent TWO, and no assertion about a single element
can see a second one. It is what the table of contents' current row, the
call-to-action's one-control-per-card rule, and product-card's
prints-no-disclosure claim are all checked with.

### A blind spot that arrived mid-flight: `aria-valuetext` (Chrome 152)

**2026-08-15.** Two before/after claims that had been green went red on CI
without a line of the component changing, and the diff was the browser: CI
installs `chrome@stable`, and stable had moved from 151 to 152.

Chrome ≤151 folded `aria-valuetext` into `ui::AXNodeData`'s `kValue`, which is
the single attribute DevTools serialises as the protocol's `valuetext`
property (`inspector_type_builder_helper.cc`, `FillWidgetProperties`). Chrome
152 gave the attribute its own `ax::mojom` string attribute, `kAriaValueText`.
The protocol still reads `kValue`, so it now reports the control's raw value —
and, for an element with no native value, nothing at all. Both binaries, same
markup:

| | `input[type=range]` | `div[role=slider]` |
|---|---|---|
| Chrome 150.0.7871.24 | `50% After, 50% Before` | `50% After, 50% Before` |
| Chrome 152.0.7977.42 | `50` | *(empty)* |

The platform mappings that feed JAWS, NVDA and VoiceOver read the new
attribute, so the value itself is not lost — the protocol went stale, not the
engine. But this harness has no channel but the protocol, so the two claims
moved to the **markup** channel alongside `aria-current`, and say so in their
own text. The component was not touched: it renders `aria-valuetext`
server-side and repaints it, and the moved check still catches a repaint that
never runs.

**The floating Chrome is the point, not the bug.** Pinning to 151 would have
kept the run green and left the kit believing something about the tree that
the tree had stopped saying. What a version bump costs is a morning; what it
buys is finding out on a PR rather than from a user.

### Closed: `text-transform` reached the accessible name

**Resolved 2026-08-12 — see DECISIONS 24.** Kept here because the shape of
the finding is the argument for the whole programme.

Chrome computes accessible names **and StaticText runs** from *rendered* text,
which has already been through `text-transform`. Twelve declarations across
ten components uppercased the kit's micro labels, so:

| Component | Source text | Reached the platform as |
|---|---|---|
| `table-of-contents` | `On this page` | `ON THIS PAGE` |
| `footnote-preview` | `Footnotes` | `FOOTNOTES` |
| `meta-list` (×10 terms) | `Reading time` | `READING TIME` |
| `breadcrumbs` | `Instrument landing systems` | `INSTRUMENT LANDING SYSTEMS` |
| `callout` | `Note` | `NOTE` |
| `page-nav` | `Previous` | `PREVIOUS` |
| `narration` | `Synthesized narration` | `SYNTHESIZED NARRATION` |

Four things about this are worth keeping.

**The repo asserted the opposite, in four places.** `callout.css`,
`docs/components/callout.md`, the callout demo page and the playground copy all
said the transform was cosmetic and that "screen readers announce a word, not
initials". A confident, plausible, repeated claim — and false. Nothing but
reading the tree back would have caught it, which is the case for layer 1 in
one sentence.

**The first measurement under-reported it.** `casing.ts` only inspects
elements that *have* an accessible name, so it found 19 names in 5 components.
The leak also hits StaticText runs, which is how callout's `NOTE` and
before/after's `BEFORE` were being read — verified directly with a control
page (`<p style="text-transform:uppercase">Note</p>` exposes StaticText
`"NOTE"`). A tool's silence is not evidence; know what it looks at.

**One earlier row was simply wrong.** The playground was listed as
`Html` → `HTML`. Its labels are authored `HTML`, `CSS`, `JavaScript` — correct
initialisms, never a leak. It was flagged by an all-caps heuristic and I wrote
it into this table without checking the source.

**And the component count itself was wrong.** This file said eleven. The fix
touched twelve `text-transform` declarations across ten component stylesheets
— before-after, breadcrumbs, call-to-action, callout, footnote-preview,
meta-list, narration, page-nav, playground, table-of-contents, with
footnote-preview and playground carrying two each. Eleven came out of the
commit message and was copied onward without being recounted, which is the
failure mode of the claim it was describing.

The fix: casing goes through `--blocks-label-transform`, default `none`. Two
guards hold it — `check-distribution` refuses a raw `text-transform`
declaration in registry CSS, and the audit sweeps every demo page for a name
that differs from its source by case alone.

---

## The manual protocol

### Pairings, in priority order

1. NVDA + Firefox (Windows)
2. VoiceOver + Safari (macOS)
3. JAWS + Chrome (Windows)
4. VoiceOver + Safari (iOS)
5. TalkBack + Chrome (Android)

### Component order

`footnote-preview` and `tabs` first — shipped longest, most interaction
surface — then `narration`, `playground`, `lightbox`, `carousel`,
`embed-facade`, `annotated-image`, `before-after`, then the static tail.

### Every pass, before the screen reader goes on

Run the AGENTS.md checklist first. A component that fails here will waste the
screen-reader half of the session:

- keyboard only, no pointer, including Tab order and every documented shortcut
- `prefers-reduced-motion: reduce`
- the print stylesheet
- forced colours
- 200% zoom, and 400% at 320px width
- JavaScript disabled — the served HTML must be complete and correct

### The script

For each component, walk its doc's **keyboard table** top to bottom, and at
every row record three things:

1. **What was announced**, verbatim, including role and state.
2. **Where focus went**, and whether it was visible.
3. **Anything said twice, said in the wrong order, or not said at all.**

Then the four questions that catch what a row-by-row walk misses:

- Entering the component cold from the page above — is it clear what it is?
- After the first interaction, does re-reading the control still describe its
  *current* state?
- With the virtual cursor (browse mode), is the whole component reachable and
  in reading order?
- If it has a live region: did it interrupt something, and would it have been
  better silent?

Record a **pass** only when every row of the keyboard table behaves as
documented. A partial result is a **known issue**, not a pass.

---

## The matrix format

Every support matrix in `docs/components/` uses this shape. The date is the
date a human ran it, never the date the file changed:

```markdown
| AT / Browser | Status | Tested | Notes |
| --- | --- | --- | --- |
| NVDA / Firefox | pass | 2026-08-12 | — |
| JAWS / Chrome | known issue | 2026-08-12 | Panel heading read twice in browse mode. |
| VoiceOver / Safari | not yet verified | — | — |
```

Statuses are exactly: `pass`, `known issue`, `fail`, `not yet verified`.

**Entries expire.** A result older than 12 months reverts to `not yet
verified` — screen readers and browsers both ship faster than that, and a
three-year-old pass is a claim about software nobody is running.

Layer 1's result is **not** a matrix row. It is a repo-wide fact
(`pnpm --filter @blocks-md/a11y run audit`), because the tree is the same tree
for every pairing.

It is green in CI, which this document asserted for two days while the audit
ran in no workflow at all. `.github/workflows/ci.yml` now installs Chrome for
Testing, serves `apps/playground/dist` on :8123 and runs the audit as a
blocking step in the same job that built it — so the bytes audited are the
bytes built, and a red tree fails the pull request. Sequence matters twice
over in that file: `pnpm build` runs first because `dist/` is gitignored and
the packages export into it, and the audit runs against a static server rather
than a dev server because a dev server injects its own overlay markup and the
harness would audit that.
