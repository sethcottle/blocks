# AGENTS.md — working on blocks

blocks is an accessible component kit for the content/editorial layer of the
web (footnote previews, narration players, tabs, disclosures — the components
that live inside rendered markdown). Accessibility is the product, not a
feature checklist.

## Commands

- `pnpm install` — workspace install (Node >= 24, pnpm 10)
- `pnpm check` — astro check + tsc across the workspace; must be green before any commit
- `pnpm build` — build publishable packages
- `pnpm dev` — run the playground app (apps/playground)
- `pnpm lint` / `pnpm format` — Biome

## Read first

- `docs/conventions.md` — the normative component contract (tokens, layers,
  progressive enhancement, i18n, docs template). Every component MUST satisfy
  its "definition of done" (§10).
- `DECISIONS.md` — append-only decision journal. Read before changing config or
  adding a dependency; append an entry when you make a decision worth keeping.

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

## Layout

- `packages/core` — @blocks-md/core: tokens.css, base.css, framework-neutral
  TS behaviors. A11y fixes land HERE so they ship as versioned updates.
- `registry/` — shadcn-CLI-compatible source distribution (Astro skins first)
- `docs/components/*.md` — one canonical doc per component; it feeds the docs
  site, llms.txt, the registry `docs` field, and the MCP server. Keep all
  sections (see conventions §9).
- `apps/playground` — Astro app for developing and visually verifying
  components. Every component gets a demo page exercising its states.

## Verifying a component

Build the playground (`pnpm check && pnpm --filter @blocks-md/playground build`),
then exercise: keyboard-only operation, screen reader announcement flow,
`prefers-reduced-motion`, print stylesheet, forced-colors, JS disabled. Do not
claim screen-reader support in docs — the support matrix says "not yet
verified" until a human tests the named AT/browser combination.
