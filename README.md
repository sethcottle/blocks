# blocks

**The accessible component kit for the content layer.**

Base UI covers your app chrome; blocks covers your words — the components that
live inside rendered markdown and MDX: footnote previews, audio narration,
image annotations, tabs, disclosures, callouts, figures, lightboxes.

- **Accessible, with evidence.** Progressive enhancement (correct without
  JavaScript, not degraded), APG-aligned keyboard behavior, forced-colors and
  print support, reduced motion by design, and per-component screen-reader
  support matrices — verified, dated, with known issues listed. Accessibility
  invariants are build errors, not lint warnings.
- **Markdown-native.** Designed for content that flows through remark/rehype —
  the kit meets authors in the markdown pipeline, not just in JSX.
- **Yours to theme.** `--blocks-*` design tokens in a cascade layer,
  `data-blocks-part` hooks on every element, `light-dark()` theming that works
  with plain CSS, Tailwind v4, or CSS Modules. Good defaults included.
- **AI-native.** shadcn-compatible registry (works with the shadcn CLI and MCP
  server), llms.txt, per-component docs written for humans and agents alike.

## Status

Pre-release. Foundation and first components under active extraction from a
production site. Watch this repo — or read `DECISIONS.md` to see how choices
get made around here.

## Layout

| Path | What |
| --- | --- |
| `packages/core` | `@blocks-md/core` — design tokens, base styles, framework-neutral behaviors |
| `registry/` | shadcn-compatible source registry (Astro components first) |
| `docs/components/` | Canonical per-component documentation |
| `apps/playground` | Development playground |
| `docs/conventions.md` | The normative component contract |
| `DECISIONS.md` | Append-only decision journal |

## License

MIT
