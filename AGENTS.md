# AGENTS.md — working on blocks

blocks is an accessible component kit for the content/editorial layer of the
web (footnote previews, narration players, tabs, disclosures — the components
that live inside rendered markdown). Accessibility is the product, not a
feature checklist.

## Commands

- `pnpm install` — workspace install (Node >= 24, pnpm 10)
- `pnpm build` — build the four publishable packages. **Run this first, before
  `check` or `dev`.** `dist/` is gitignored and the packages resolve through
  exports maps pointing into it, so on a fresh clone `pnpm check` reports
  ts(2307) for `@blocks-md/remark` and the playground cannot resolve
  `@blocks-md/core/behaviors/*` until something has built. Both steps passed
  locally only because an earlier build had left a `dist/` behind, and CI built
  nothing at all until DECISIONS 28.
- `pnpm check` — astro check + tsc across the workspace; must be green before any commit
- `pnpm test` — the suites in rehype, remark and specimens. Those three are the
  only packages with a `test` script; core, a11y, the registry and the
  playground have none, which is why the audit below is what reads the
  behaviors and the components
- `pnpm check:distribution` — the distribution guard: registry index against
  item documents, item `files[]` against the tree, the conventions §9 doc
  template, llms.txt against each doc's frontmatter, emitted `.d.ts`
  specifiers, and the publish invariants on every public manifest
- `pnpm dev` — run the playground app (apps/playground), after `pnpm build`
- `pnpm --filter @blocks-md/a11y run audit` — the accessibility-tree audit.
  Needs a built playground served on :8123 and a Chrome; the recipe and the
  reason `run` is not optional are in `docs/at-testing.md`
- `pnpm lint` / `pnpm format` — Biome. `lint` gates errors only, and errors
  here are formatter diffs: run `pnpm format` before pushing. Of its 249
  warnings, 243 are one known false positive (Biome reads an `.astro`
  frontmatter without the template it feeds, so every component used only in
  markup reads as unused) — do not act on the offered fix, it deletes imports
  the playground needs. The remaining 6 are real and unaddressed: 4
  `noDescendingSpecificity`, 2 `useOptionalChain`

## Read first

- `docs/conventions.md` — the normative component contract (tokens, layers,
  progressive enhancement, i18n, docs template). Every component MUST satisfy
  its "definition of done" (§10).
- `DECISIONS.md` — append-only decision journal. Read before changing config or
  adding a dependency; append an entry when you make a decision worth keeping.
- `docs/at-testing.md` — the two evidence layers. Read it before you write,
  move, or believe anything in a support matrix.

## Non-negotiables

1. Never remove or suppress focus styles. The focus ring lives in
   `packages/core/src/styles/base.css`; components may adjust
   `outline-offset` only.
2. No hex colors, raw durations, or font stacks in component CSS — tokens only
   (`--blocks-*`). Every color pair needs a measured WCAG contrast ratio in a
   comment (computed, not estimated).
3. Served HTML must be complete and correct with JavaScript disabled.
   Enhancement gates on `data-blocks-ready`.
4. No component-level `prefers-reduced-motion` queries — motion composes from
   tokens (see conventions §3). JS reads `matchMedia` live.
5. No hardcoded UI strings in behaviors — everything overridable via a
   `strings` object with English defaults.
6. Accessibility invariants are build errors, not lint warnings. Guard messages
   name the file and print the fix.
7. Meaning is document text, never ARIA-only. Prefer visually-hidden spans over
   `aria-label`.
8. Demo images: use the shared placeholder
   `apps/playground/public/placeholder-600x400.svg` (600×400). Do NOT
   hand-author or generate bespoke demo artwork — it wastes resources and will
   be refined later. Functional media (audio/video/captions) that a component
   exists to play is fine.
9. No `text-transform` declaration in registry CSS — casing goes through
   `--blocks-label-transform` (default `none`). It is not a cosmetic property:
   Chrome computes accessible names *and* StaticText runs from RENDERED text,
   so an uppercased "Note" reaches the platform as "NOTE" and no attribute can
   rename a text run. The repo asserted the opposite in four places, confidently
   and wrongly, until the tree was read back (DECISIONS 24); a guard now refuses
   the declaration and the audit sweeps for the effect.

## Layout

- `packages/core` — @blocks-md/core: tokens.css, base.css, framework-neutral
  TS behaviors. A11y fixes land HERE so they ship as versioned updates.
- `packages/rehype`, `packages/remark` — the markdown-pipeline plugins and the
  lint rules that turn the kit's build guards into pipeline errors
- `packages/specimens` — token specimens, and `src/colour.ts`, which is the
  only sanctioned way to produce a contrast ratio for this repo
- `packages/a11y` — the accessibility-tree harness (private, never published).
  Checks are written from each doc's `a11y_summary`, NOT from the source: an
  expectation invented from what a control looks like will contradict a
  component that chose its semantics deliberately.
- `registry/` — shadcn-CLI-compatible source distribution (Astro skins first).
  One registry per framework, bare item names in each — no `tabs-react`, and a
  guard refuses a framework suffix (DECISIONS 30).
- `docs/components/*.md` — one canonical doc per component; it feeds the docs
  site, llms.txt, the registry `docs` field, and the MCP server. Keep all
  sections (see conventions §9).
- `apps/playground` — Astro app for developing and visually verifying
  components. Every component gets a demo page exercising its states. Its own
  page CSS is unlayered app styles that reach into kit components: five
  separate defects have come from exactly that, so exclude `blocks-` markup
  from any element rule you add here.
- `scripts/` — `check-distribution.mjs` (the distribution guard) and
  `fix-dts-specifiers.mjs`, which rewrites `./name.ts` out of the declaration
  emit in every package build

## Verifying a component

Run what CI runs, in CI's order — `pnpm build` first for the reason above, and
`pnpm lint` last:

```bash
pnpm build && pnpm check && pnpm test && pnpm check:distribution
pnpm --filter @blocks-md/playground build
pnpm --filter @blocks-md/a11y run audit   # needs the built playground on :8123
pnpm lint
```

Green there proves the types, the guards and the computed tree — not that the
component is usable. Then exercise it by hand: keyboard-only operation including every documented
shortcut, screen reader announcement flow, `prefers-reduced-motion`, the print
stylesheet, forced-colors, 200% zoom and 400% at 320px width, and JavaScript
disabled — where the served HTML must be complete and correct, not merely
degraded.

Do not claim screen-reader support in docs. **A support matrix cell says "not
yet verified" until a human tests the named AT/browser combination**, and a
green audit run does not change that: it reads Chrome's computed tree and
observes no speech, order, verbosity, interruption, mode switch or rotor. The
split, the pairing priority, and the script to run are `docs/at-testing.md`.

When you add a component, it needs a check in `packages/a11y/src/checks.ts` —
coverage is asserted against `docs/components/*.md`, so the audit fails on a
component nobody checked rather than passing in silence.
