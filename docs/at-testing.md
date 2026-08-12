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

This layer is `packages/a11y`. It runs headless Chrome, drives each component
into the states its docs make claims about, and reads the tree back through the
Chrome DevTools Protocol.

```bash
pnpm --filter @blocks-md/playground build
pnpm --filter @blocks-md/playground preview   # or any static server on :8123
pnpm --filter @blocks-md/a11y audit
```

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

## Findings from the first layer-1 pass (2026-08-12)

**47 of 47 claims hold, across 26 of 26 components.** Coverage is asserted
against `docs/components/*.md`, so a component added without a check fails the
run — a suite that only reports on what it happens to cover is how something
ships unaudited with everything green.

The pass drove disclosure, tabs, carousel, before/after, the lightbox, the
table of contents and the embed façade through their state transitions and
read the tree at each one. Every state was where its doc said it would be,
including the ones easy to get half-right: tabs moving `aria-selected` OFF the
old tab, the carousel re-enabling *Previous* after leaving the first slide,
before/after's `valuetext` tracking the seam, and the TOC writing exactly one
`aria-current="location"` — never two — once a section is in view.

**Every check that failed was the check's fault, not a component's.** That is
worth recording, because it is the failure mode of an audit like this:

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

### Open finding: `text-transform` reaches the accessible name

**19 accessible names across 5 components are uppercased by CSS alone.**
Chrome computes an accessible name from *rendered* text, and rendered text has
been through `text-transform`. So:

| Component | Source text | Exposed to the platform as |
|---|---|---|
| `table-of-contents` | `On this page` | `ON THIS PAGE` |
| `footnote-preview` | `Footnotes` | `FOOTNOTES` |
| `meta-list` (×10 terms) | `Reading time` | `READING TIME` |
| `breadcrumbs` | `Index` | `INDEX` |
| `playground` | `Html` | `HTML` |

Nothing in the markup is wrong. A purely visual declaration is reaching a
layer it has no business in, and some screen readers treat a run of capitals as
an initialism and spell it out. It is **not** a WCAG failure — no success
criterion requires case fidelity in the accessible name — so this is a quality
question, not a compliance one.

Note that `table-of-contents-summary` computes `ON THIS PAGE` while carrying
`text-transform: none` itself: the leak arrives through the accname algorithm
from an uppercased descendant, so auditing the styled element alone would miss
it.

Three ways out, none free:

1. **`font-variant-caps: all-small-caps`** — a font feature, not a transform,
   so the name stays `On this page`. Changes the look: small caps, not full
   caps.
2. **An explicit `aria-label` in the real casing** — keeps the look exactly,
   duplicates every string, and contradicts conventions §5 (meaning is
   document text, not an attribute).
3. **Accept and document it** — cheapest, and defensible given it is not a
   failure.

Unresolved; needs a decision. Reproduce with:

```bash
node --experimental-strip-types packages/a11y/src/casing.ts /table-of-contents/ /meta-list/
```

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
(`pnpm --filter @blocks-md/a11y audit`, green in CI), because the tree is the
same tree for every pairing.
