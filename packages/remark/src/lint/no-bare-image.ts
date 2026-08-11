/*
  blocks:no-bare-image — a markdown image is refused, and the message prints
  the block to write instead.

  THIS IS ProseImage'S IDEA, generalised. `![alt](src)` cannot carry width
  and height, so the browser cannot reserve the image's box and the page
  reflows when the file decodes. That is unfixable at render time: intrinsic
  size is not knowable without reading the file, and by then the layout has
  already shifted. It is also invisible in review — the markdown is correct
  markdown, the page looks finished, and the defect only exists for a reader
  on a slow connection who was mid-sentence when the paragraph jumped.

  So a bare image is an error, and the error carries the exact replacement
  with the author's own `src` and `alt` already in it, in both authoring
  forms plus the pipeline one. A refusal that says "use a figure" and stops
  is a refusal that gets worked around.

  THE RULE HAS AN OFF SWITCH AND IT IS THE HONEST ONE: a pipeline running
  `rehypeFigure` from `@blocks-md/rehype` upgrades markdown images into
  figures itself, probing the file for the dimensions this message asks the
  author to type. That pipeline should turn this rule off, and the message
  says so rather than leaving somebody to discover the two features arguing.

  THE SECOND HALF is the hand-written `<img>`, which is the shape an author
  reaches for once this rule has refused the first one. There the checks are
  the component's own props read off attributes: dimensions that can reserve
  a box, alt that is either real text or an explicit decorative claim, and a
  loading decision rather than a guess. An `alt=""` with no
  `role="presentation"` is indistinguishable from a forgotten alt attribute,
  which is why the pair is required together.
*/

import type { Image, ImageReference, Root } from "mdast";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { report } from "../message.ts";
import { blocksRule } from "./rule.ts";
import { maskCode, pointAt, tagsIn } from "./source.ts";

export const NO_BARE_IMAGE = "no-bare-image";

/** The served figure, with what the author already typed filled in. */
function figureBlock(src: string, alt: string): string {
  return `<figure class="blocks-figure" data-blocks-part="figure"><img class="blocks-figure__media" src="${src}" alt="${alt}" width="0" height="0" loading="lazy" decoding="async"></figure>`;
}

export function checkNoBareImage(tree: Root, file: VFile): void {
  visit(tree, (node) => {
    if (node.type !== "image" && node.type !== "imageReference") return;

    const image = node as Image | ImageReference;
    const src = image.type === "image" ? image.url : `#${image.identifier}`;
    const alt = image.alt ?? "";

    report(file, node, NO_BARE_IMAGE, [
      "Markdown image syntax cannot carry width and height, so the browser cannot reserve the image's box and the page reflows when the file decodes.",
      "Intrinsic size is not knowable at render time, which is why this is a refusal rather than a warning.",
      `Write the figure instead: ${figureBlock(src, alt || "Describe what the image shows in this context.")} — with the real intrinsic pixel size in place of the zeros.`,
      `In .astro or .mdx: <Figure src="${src}" alt="${alt || "…"}" width={0} height={0} />.`,
      "Or add `rehypeFigure` from @blocks-md/rehype, which probes the file and writes all of that for you — then turn this rule off.",
      "See docs/components/figure.md.",
    ]);
  });

  /* The hand-written form, checked the way the component's props are: the
     markup a pipeline sees is the only authoring surface a plain markdown
     page has, so each attribute is read rather than the whole tag refused. */
  const source = maskCode(tree, file);

  for (const tag of tagsIn(source)) {
    if (tag.name !== "img") continue;

    const place = pointAt(source, tag.index);
    const src = tag.attribute("src") ?? "(no src)";
    const say = (sentences: string[]) =>
      report(file, place, NO_BARE_IMAGE, [`This <img> (src: ${src})`, ...sentences]);

    for (const name of ["width", "height"] as const) {
      const raw = tag.attribute(name);

      if (raw === null) {
        say([
          `has no ${name} attribute, so it cannot reserve its box and the page will reflow when it decodes.`,
          `Add ${name}="…" with the real intrinsic pixel size of the file.`,
        ]);
        continue;
      }

      const value = Number(raw);
      if (!Number.isInteger(value) || value <= 0) {
        say([`has ${name}="${raw}", which is not a positive whole number of pixels.`]);
      }
    }

    const alt = tag.attribute("alt");

    if (alt === null) {
      say([
        "has no alt attribute, so a screen reader announces its filename, which is worse than silence.",
        'Add alt="…" describing what the image shows here.',
        'If it genuinely says nothing the surrounding text does not, write alt="" role="presentation" to mark it decorative on purpose.',
      ]);
    } else if (
      alt.trim() === "" &&
      (tag.attribute("role") ?? "").toLowerCase() !== "presentation"
    ) {
      say([
        'has alt="" with no role="presentation", which is indistinguishable from a forgotten alt attribute.',
        'Add role="presentation" if the image really is decorative, or write the alt text.',
      ]);
    }

    const loading = tag.attribute("loading");
    if (loading !== "lazy" && loading !== "eager") {
      say([
        "has no loading decision on it.",
        'Add loading="lazy" for anything below the fold, which is nearly everything in a body, or loading="eager" for an image visible on arrival.',
      ]);
    }
  }
}

export const remarkLintNoBareImage = blocksRule(NO_BARE_IMAGE, checkNoBareImage);
