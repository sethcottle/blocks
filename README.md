# blocks

**The accessible component kit for the content layer.**

Base UI covers your app chrome; blocks covers your words — the components that
live inside rendered markdown and MDX: footnote previews, audio narration,
image annotations, tabs, disclosures, callouts, figures, lightboxes.

26 components today, each with exactly one registry item and one canonical doc.
Nobody has to remember that mapping: `pnpm check:distribution` fails when a
component, its item and its doc stop agreeing, in either direction.

- **Accessible, with evidence.** Progressive enhancement (correct without
  JavaScript, not degraded), APG-aligned keyboard behavior, forced-colors and
  print support, and reduced motion by design. Accessibility invariants are
  build errors, not lint warnings. Every component ships a screen-reader
  support matrix naming the AT/browser pairings — and every row currently
  reads **not yet verified**, because no human has run those sessions yet. A
  matrix full of honest blanks is the point: nothing here claims support it
  has not earned.
- **The machine layer is real, and it is the weaker one.** Every "announces
  as" claim in these docs is a claim about the tree the browser computes, and
  that much is mechanisable, so `packages/a11y` drives headless Chrome over
  the built playground, pushes each component through the states its doc makes
  claims about, and reads the computed accessibility tree back. It covers 26
  of 26 components and asserts that coverage against `docs/components/`, so a
  component added without a check fails the run — and it blocks CI. It still
  moves no matrix cell. It is Chrome only, and it observes no speech, no
  reading order, no verbosity, no interruption, no mode switch and no rotor;
  a correct tree can be narrated badly. The two layers, and why collapsing
  them would be the easiest lie in this repository, are
  [docs/at-testing.md](docs/at-testing.md).
- **Composable on purpose.** These components live inside one article and
  inside each other, so the kit writes down who owns the document, the
  keyboard and the top layer — which behaviors enhance the whole page, which
  may bind a page-wide key, and what each one writes outside its own subtree
  ([conventions §11](docs/conventions.md#11-composition)). A code fence, a
  zoomable figure and a table-of-contents target inside one tab set is an
  ordinary editorial page here, not a corner case.
- **Markdown-native.** Designed for content that flows through remark/rehype —
  the kit meets authors in the markdown pipeline, not just in JSX.
- **shadcn-native out of the box.** The default palette *is* shadcn/ui's
  current theme — neutral, monochrome, zero chroma end to end — and every
  color with a counterpart there is bridged to it: define `--background`,
  `--foreground`, `--primary`, `--muted` or `--border` and the kit paints
  **your** palette, with no configuration and no build step. Define nothing and
  it paints the measured defaults. Same for `--radius`.
- **Yours to theme.** `--blocks-*` design tokens in a cascade layer,
  `data-blocks-part` hooks on every element, `light-dark()` theming that works
  with plain CSS, Tailwind v4, or CSS Modules. Good defaults included.
- **AI-native.** A shadcn-CLI-compatible source registry (not hosted yet — see
  Status), llms.txt, and per-component docs written for humans and agents
  alike, kept in step with the registry by a blocking CI guard.

## Theming

Every color is one declaration with `light-dark()`, and the ones shadcn/ui has
a name for are bridged to it:

```css
--blocks-ink: var(--foreground, light-dark(#0a0a0a, #fafafa));
```

So the kit follows your variables where you have them and its own measured
defaults where you do not. The mapping is `--background` → the page plane,
`--card` → the raised plane, `--muted` → the hover plane, `--foreground` and
`--muted-foreground` → the two ends of the text ramp, `--primary` /
`--primary-foreground` → the accent pair, `--border` → hairlines, `--radius` →
the image-corner step. Opting one out is one declaration: redeclare the
`--blocks-*` token yourself.

Two things worth knowing before you ship:

- **`--blocks-focus` deliberately does not bridge `--ring`.** shadcn's light
  `--ring` measures 2.58:1 on their own background, under the 3:1 a focus
  indicator owes (WCAG 1.4.11). The kit ships a measured, compliant default
  instead. If you have checked your own ring, opt in with one line:
  `:where(:root, .blocks) { --blocks-focus: var(--ring); }`
- **If you switch themes with a `.dark` class, add `color-scheme` to it.** A
  class cannot move `color-scheme`, so without this the bridged colors go dark
  while your form controls, scrollbars and caret stay light:

  ```css
  :root { color-scheme: light }
  .dark  { color-scheme: dark }
  ```

Every color pair in the kit carries its measured WCAG ratio in a comment,
recomputed from the token file rather than estimated — see
[`packages/core/src/styles/tokens.css`](packages/core/src/styles/tokens.css)
and [DECISIONS 20](DECISIONS.md).

## Status

Pre-release. Foundation and first components under active extraction from a
production site. Watch this repo — or read `DECISIONS.md` to see how choices
get made around here.

**The `@blocks` registry namespace is not hosted yet.** Every component doc
prints `npx shadcn@latest add @blocks/<name>` as the eventual shape, and that
command cannot resolve today: shadcn looks `@blocks` up in your own
`components.json`, and nothing is served for it to point at. Install by copying
`registry/src/astro/<name>/` into `src/components/blocks/<name>/` and running
`pnpm add @blocks-md/core` — the manual path in every doc. What shipping the
hosted registry takes is written down in
[docs/packages/core.md](docs/packages/core.md#installing-components-from-the-registry).

**The four packages have not had their first npm release either.** They sit at
`0.0.0` and publish from this repository through changesets
([`.changeset/README.md`](.changeset/README.md),
[`.github/workflows/release.yml`](.github/workflows/release.yml)), so
`pnpm add @blocks-md/core` resolves nothing until that release lands. Every
install instruction in these docs is written for the release rather than for
this hour; until then the workspace is the only source. Delete this paragraph
when the first version is published.

## Layout

| Path | What |
| --- | --- |
| `packages/core` | `@blocks-md/core` — design tokens, base styles, framework-neutral behaviors |
| `packages/rehype` | `@blocks-md/rehype` — rehype plugins that upgrade pipeline HTML into blocks markup |
| `packages/remark` | `@blocks-md/remark` — markdown directives for the kit, plus lint rules |
| `packages/specimens` | `@blocks-md/specimens` — token specimens derived from `tokens.css` |
| `packages/a11y` | The accessibility-tree harness. Private — it audits the kit, it is not part of it |
| `registry/` | shadcn-compatible source registry (Astro components first) |
| `docs/components/` | Canonical per-component documentation |
| `docs/packages/` | Canonical per-package documentation |
| `apps/playground` | Development playground |
| `docs/conventions.md` | The normative component contract |
| `docs/at-testing.md` | The two evidence layers, the manual script, and the matrix format |
| `AGENTS.md` | Contributor rules — commands, the non-negotiables, the verification checklist |
| `DECISIONS.md` | Append-only decision journal |
| `scripts/check-distribution.mjs` | The distribution guard — registry, docs and llms.txt must agree (`pnpm check:distribution`) |

## Develop

Node >= 24, pnpm 10 — the exact version is pinned in `packageManager`, which is
also where CI reads it from.

```bash
pnpm install
pnpm build   # publishable packages — do this before anything else
pnpm dev     # the playground, on :4321 (or $PORT)
```

`pnpm build` really is first, and not as a matter of taste: `dist/` is
gitignored, and the packages resolve through exports maps that point into it —
so on a fresh clone `pnpm dev` cannot resolve `@blocks-md/core/behaviors/*` and
`pnpm check` reports missing modules until something has built.

| Command | What |
| --- | --- |
| `pnpm check` | `astro check` + `tsc` across the workspace |
| `pnpm test` | The suites in `rehype`, `remark` and `specimens` |
| `pnpm check:distribution` | Registry, docs and llms.txt must agree |
| `pnpm lint` / `pnpm format` | Biome |

CI runs all of these except `pnpm format` on pushes to `main` and on every
pull request, plus a playground build and the accessibility-tree audit over
what that build wrote. `format` is a local step — `lint` fails on a formatter
diff, so CI catches an unformatted tree without rewriting it. The full
contributor rules — the non-negotiables, and what verifying a component
actually involves — are in [AGENTS.md](AGENTS.md).

## License

MIT
