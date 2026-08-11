# @blocks-md/rehype

Five rehype plugins that upgrade what your markdown pipeline emits into
[blocks](https://blocks.md) served markup — footnote previews, figures with
measured intrinsic dimensions, opt-in lightbox zoom, tab sets, and the prose
hardening (table wrappers, code-block naming, honest new-tab links).

Every kit component is **complete without JavaScript by contract**, so these
plugins are safe on any static site: what they add is HTML. The behavior that
upgrades that HTML further — the preview panel, the tablist, the lightbox
dialog, the conditional tab stop — lives in `@blocks-md/core` and only runs on
pages that import it.

**Accessibility invariants are build errors here, not lint warnings.** An image
with no alt, a tab set with no label, a data table with no name, a zoomable
image nothing can name: each refuses the build through `file.fail`, so your
reporter prints the file, the line, the fix, and a greppable rule id.

## Install

```bash
pnpm add -D @blocks-md/rehype
```

Then, for the components you use, install the runtime and the styles:

```bash
pnpm add @blocks-md/core
```

## Usage

```js
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";

import {
  rehypeFigure,
  rehypeFootnotePreview,
  rehypeLightbox,
  rehypeProse,
  rehypeTabs,
} from "@blocks-md/rehype";

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeFootnotePreview)
  .use(rehypeTabs)
  .use(rehypeFigure, { resolveFrom: ["public"] })
  .use(rehypeLightbox)
  .use(rehypeProse, { site: "https://example.com" })
  .use(rehypeStringify);
```

Astro (`astro.config.mjs`) — the same list under `markdown.rehypePlugins`:

```js
export default defineConfig({
  markdown: {
    rehypePlugins: [
      rehypeFootnotePreview,
      rehypeTabs,
      [rehypeFigure, { resolveFrom: ["public"] }],
      rehypeLightbox,
      [rehypeProse, { site: "https://example.com" }],
    ],
  },
});
```

## The plugins

| Plugin | What it does |
| --- | --- |
| `rehypeFootnotePreview` | Names every remark-gfm footnote reference ("Footnote 1") with visually hidden document text, drops the generated `aria-describedby`, stamps the theming parts, and claims `data-blocks-ready` so the runtime does not name them twice. |
| `rehypeFigure` | Turns a markdown image on its own line into figure served markup, **measuring intrinsic dimensions from the file on disk** (never over the network), and refuses an image that has neither alt text nor an explicit decorative claim. |
| `rehypeLightbox` | Stamps `data-zoom` on the figures a reader may open full screen, appends the one empty `<blocks-lightbox>` element, and carries the no-alt-no-zoom refusal. |
| `rehypeTabs` | Turns a run of adjacent code fences — and directive-marked headed sections — into `<blocks-tabs>` served markup: a run of headed sections, all visible. The tablist is built at runtime, never at build time. |
| `rehypeProse` | Wraps tables and code blocks as named scroll regions whose tab stop ships and is *subtracted* by the runtime when the content fits, and annotates links that open new tabs in both channels. |

Full options, emitted markup, and every refusal:
[`docs/packages/rehype.md`](../../docs/packages/rehype.md).

## Testing

```bash
node --test test/*.test.ts     # Node >= 24 strips the types itself
pnpm --filter @blocks-md/rehype test
```

## License

MIT
