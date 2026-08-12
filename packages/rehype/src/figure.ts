/*
  blocks — rehypeFigure: the images a markdown pipeline emits, upgraded to the
  figure component's served markup, with the two rules that make an image safe
  enforced where the author can still fix them.

  THE TWO RULES, both build errors (conventions §8):

  1. ALT IS REQUIRED, OR DECORATIVE IS DECLARED. `![](photo.png)` produces
     `<img alt="">`, which is indistinguishable in a diff from a forgotten alt
     and means the opposite thing. So an empty alt has to say it meant it:
     `role="presentation"` alongside `alt=""` is the claim, exactly as the
     figure component's hand-written-markup guard already demands, and
     anything else refuses to build with the message that says so.

  2. THE BOX IS RESERVED BEFORE THE BYTES ARRIVE. Markdown image syntax cannot
     carry width and height, which is why the figure component's markdown
     guard refuses `![alt](src)` outright — a build cannot know intrinsic size
     without looking at the file. A PIPELINE CAN LOOK AT THE FILE. That is the
     whole reason this plugin exists and the reason the kit can now accept
     plain markdown images at all: local srcs are probed from disk
     (util/image-size.ts), the numbers land on the <img>, and the browser
     derives the aspect ratio and reserves the box before a single byte
     arrives. An image whose size cannot be established does not silently ship
     without one; it fails the build with instructions.

  WHAT IS NEVER DONE: a remote src is NEVER fetched. A build that reaches out
  over the network for an intrinsic size depends on somebody else's uptime,
  breaks in an offline or sandboxed CI, and pings a third party on every
  rebuild. Remote images owe explicit `width` and `height` (which an attribute
  syntax — @blocks-md/remark's, rehype-attr, MDX — can supply), and the
  refusal says so in one line.

  ONLY IMAGES THAT ARE ALONE IN A PARAGRAPH BECOME FIGURES, because a <figure>
  inside a <p> is not a tree HTML has: the parser closes the paragraph and the
  document you served is not the document you built. An image inside a
  sentence stays exactly where it is — and still has to satisfy rule 1, which
  is about the image rather than about the wrapper.
*/

import type { Element, ElementContent, Parent, Root } from "hast";
import type { Plugin } from "unified";
import type { VFile } from "vfile";

import { refuse } from "./util/guard.ts";
import {
  classNames,
  element,
  getString,
  hasClass,
  hasProperty,
  isElement,
  isWhitespace,
  propertyKey,
  removeProperty,
  replaceChild,
  setProperty,
} from "./util/hast.ts";
import { PROBEABLE_FORMATS, probeImageSizeCached } from "./util/image-size.ts";
import { isAbsoluteUrl, resolveLocalSrc, type SrcResolver } from "./util/src.ts";

export type FigureSize = "column" | "wide" | "bleed";
export type FigureFrame = "raised" | "plain" | "hairline";

export interface RehypeFigureOptions {
  /**
   * Where a local `src` is looked up on disk.
   *
   * A root-relative src (`/img/x.png`) is joined onto each root in turn; a
   * relative one (`./x.png`) resolves against the markdown file's own
   * directory first, then the roots. Defaults to `["public"]` — Astro's,
   * Eleventy's and Next's static directory — resolved against {@link cwd}.
   *
   * Pass a function for anything else (a CDN mirror on disk, a content
   * collection with co-located assets): return an absolute path, or
   * `undefined` to say "not a local file".
   */
  resolveFrom?: string[] | SrcResolver;
  /** Base for relative {@link resolveFrom} roots. Defaults to `process.cwd()`. */
  cwd?: string;
  /**
   * Where a caption comes from. `"title"` (default) uses the markdown image
   * title — `![alt](src "The caption")` — and REMOVES the title attribute,
   * because a caption that is also a tooltip is a caption that half the
   * readers get twice and pointer-less readers get as a hover promise nobody
   * can keep. `"off"` leaves titles alone and captions nothing.
   */
  caption?: "title" | "off";
  /** Keep the `title` attribute after using it as a caption. Off by default,
      for the reason above. */
  keepTitle?: boolean;
  /**
   * Probe local files for intrinsic dimensions. On by default. Turn it off in
   * an environment with no file system (a browser playground, a worker), and
   * every image then owes explicit `width` and `height`.
   */
  probe?: boolean;
  /**
   * What happens to an image that is NOT alone in its paragraph. `"check"`
   * (default) leaves the markup alone and still enforces the alt rule.
   * `"ignore"` skips it entirely.
   */
  inlineImages?: "check" | "ignore";
  /** Extra classes for every generated `<figure>`. */
  className?: string | string[];
}

/* The attribute surface an authoring layer (a directive, rehype-attr, MDX)
   can put on the image to reach the props the component takes. Read on the
   <img>; consumed, then removed, so they never reach the served HTML. */
const ATTR_CAPTION = "data-blocks-caption";
const ATTR_SIZE = "data-blocks-size";
const ATTR_FRAME = "data-blocks-frame";
const ATTR_PRIORITY = "data-blocks-priority";

const SIZES: FigureSize[] = ["column", "wide", "bleed"];
const FRAMES: FigureFrame[] = ["raised", "plain", "hairline"];

interface Standalone {
  /** The paragraph (or root-level parent) the figure replaces. */
  container: Parent;
  /** The node inside the container that is replaced — the paragraph itself,
      or the image/anchor when the image sits at the top level already. */
  subject: ElementContent;
  /** The element that goes into the figure: the image, or the anchor around
      it (a linked image is a link with a picture in it, and the link is the
      author's). */
  wrapper: Element;
}

/*
  The parts another kit pass may already have added INSIDE an anchor. They are
  the new-tab warning's two channels — a visually hidden note and an
  aria-hidden glyph — and neither is content sitting beside the image: they
  describe the link itself.

  Skipping them is what makes the plugin order-independent for the one case
  where it was not. rehypeProse before rehypeFigure appends both to a linked
  image's anchor; counted as siblings, the image stopped being standalone, so
  the figure upgrade AND the intrinsic-dimensions refusal were both silently
  skipped — a remote image with no width or height shipping with no message,
  which is the exact case rule 2 exists to refuse.
*/
const LINK_DECORATION_PARTS = new Set(["prose-link-new-tab", "prose-link-mark"]);

function isLinkDecoration(node: ElementContent): boolean {
  return isElement(node) && LINK_DECORATION_PARTS.has(getString(node, "data-blocks-part") ?? "");
}

/**
 * Whether an image is a block-level image — the only shape that becomes a
 * figure.
 *
 * True for `<p><img></p>` and `<p><a><img></a></p>` (the two shapes CommonMark
 * produces for an image on its own line) with nothing else but whitespace —
 * or a kit-authored link decoration — beside it. `<figure>` is not phrasing
 * content, so an image inside a sentence cannot become one without the HTML
 * parser rewriting the tree underneath the document.
 */
function standaloneOf(image: Element, ancestors: Parent[]): Standalone | null {
  const parent = ancestors[ancestors.length - 1];
  if (parent === undefined) return null;

  const meaningful = (node: Parent): ElementContent[] =>
    (node.children as ElementContent[]).filter(
      (child) => !isWhitespace(child) && !isLinkDecoration(child),
    );

  /* Directly in a paragraph. */
  if (isElement(parent, "p")) {
    const siblings = meaningful(parent);
    if (siblings.length !== 1 || siblings[0] !== image) return null;
    const grandparent = ancestors[ancestors.length - 2];
    if (grandparent === undefined) return null;
    return { container: grandparent, subject: parent, wrapper: image };
  }

  /* Wrapped in a link that is itself alone in a paragraph. */
  if (isElement(parent, "a")) {
    const inLink = meaningful(parent);
    if (inLink.length !== 1 || inLink[0] !== image) return null;

    const grandparent = ancestors[ancestors.length - 2];
    if (!isElement(grandparent, "p")) return null;
    const siblings = meaningful(grandparent);
    if (siblings.length !== 1 || siblings[0] !== parent) return null;

    const above = ancestors[ancestors.length - 3];
    if (above === undefined) return null;
    return { container: above, subject: grandparent, wrapper: parent };
  }

  return null;
}

function positiveInteger(value: string | undefined): number | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const number = Number(trimmed);
  return Number.isInteger(number) && number > 0 ? number : null;
}

/** srcset/sizes travel together whenever the candidates carry width
    descriptors: without sizes the browser assumes 100vw and downloads the
    viewport-width candidate for a reading-column figure. */
function assertResponsive(file: VFile, image: Element, srcset: string, sizes: string | undefined) {
  if (srcset.trim() === "") {
    refuse(file, image, "blocks:figure:srcset-empty", [
      "This image has an empty srcset.",
      "Give it real candidates or drop the attribute entirely.",
    ]);
  }
  const hasWidthDescriptors = /\s\d+w(\s*,|\s*$)/.test(srcset);
  if (hasWidthDescriptors && (sizes === undefined || sizes.trim() === "")) {
    refuse(file, image, "blocks:figure:srcset-without-sizes", [
      "This image's srcset uses width descriptors but carries no sizes.",
      "Without sizes the browser assumes the image spans the whole viewport (100vw) and downloads the largest candidate for a figure that renders at the reading measure — silently, on every visit.",
      'Add sizes describing the rendered width, e.g. sizes="(max-width: 46rem) 100vw, 46rem".',
    ]);
  }
}

/**
 * Markdown images → figure served markup.
 *
 * Idempotent: an `<img>` that already carries `data-blocks-part="figure-media"`
 * (or sits inside a `figure.blocks-figure`) is left alone, so a second run —
 * or a pipeline that ran this plugin before another plugin re-entered the
 * tree — cannot produce a figure inside a figure.
 */
export const rehypeFigure: Plugin<[RehypeFigureOptions?], Root> = (options = {}) => {
  const caption = options.caption ?? "title";
  const keepTitle = options.keepTitle ?? false;
  const probe = options.probe ?? true;
  const inlineImages = options.inlineImages ?? "check";
  const extraClasses =
    typeof options.className === "string" ? [options.className] : (options.className ?? []);

  return (tree: Root, file: VFile): void => {
    const upgrades: Array<{ standalone: Standalone; figure: Element }> = [];

    /* visitParents-style traversal by hand, because the upgrade needs the
       whole ancestor chain (paragraph, link, and the parent the figure
       replaces) and mutation is deferred until the walk is over — replacing
       nodes mid-visit is how a tree walker starts skipping siblings. */
    const walk = (node: Root | Element, ancestors: Parent[]): void => {
      for (const child of [...node.children]) {
        if (child.type !== "element") continue;
        if (child.tagName === "img") {
          collect(child, [...ancestors, node]);
          continue;
        }
        walk(child, [...ancestors, node]);
      }
    };

    const collect = (image: Element, ancestors: Parent[]): void => {
      /* Already ours (a second run, or hand-written kit markup). */
      if (getString(image, "data-blocks-part") === "figure-media") return;
      if (ancestors.some((node) => isElement(node) && hasClass(node, "blocks-figure"))) return;

      const standalone = standaloneOf(image, ancestors);
      /* An inline image the consumer has asked this plugin to leave entirely
         alone. Everything below — the alt rule included — is skipped, which
         is what "ignore" means and why it is not the default. */
      if (standalone === null && inlineImages === "ignore") return;

      const src = getString(image, "src") ?? "";
      const alt = getString(image, "alt");
      const role = getString(image, "role");
      const decorative = role === "presentation" || role === "none";

      /* RULE 1 — alt, or an explicit claim that there is none to give. This
         one applies to every image in the document, inline images included:
         it is about the image, not about the wrapper. */
      if (decorative) {
        if (alt !== undefined && alt.trim() !== "") {
          refuse(file, image, "blocks:figure:decorative-with-alt", [
            `This image (src: ${src}) is marked role="presentation" and also carries alt text, and the two contradict each other.`,
            "A presentational image is removed from the accessibility tree, so its alt text would never be read.",
            "Drop the role if the image carries meaning, or drop the alt text if it does not.",
          ]);
        }
      } else if (alt === undefined || alt.trim() === "") {
        refuse(file, image, "blocks:figure:alt-required", [
          `This image (src: ${src}) has no alt text.`,
          "A screen reader announces an image with no alt as its filename, which is worse than silence.",
          "Describe what the image shows in this context, not what the file is.",
          'If it genuinely says nothing the surrounding text does not already say, mark it decorative explicitly — alt="" together with role="presentation" — because an empty alt on its own is indistinguishable from a forgotten one.',
        ]);
      }

      /* An inline image has now been checked, which is all this plugin does
         to one: <figure> is not phrasing content, so upgrading an image
         inside a sentence would have the HTML parser rewrite the tree
         underneath the document. */
      if (standalone === null) return;

      const captionText =
        getString(image, ATTR_CAPTION) ??
        (caption === "title" ? getString(image, "title") : undefined);

      if (decorative && captionText !== undefined && captionText.trim() !== "") {
        refuse(file, image, "blocks:figure:decorative-with-caption", [
          `This image (src: ${src}) is marked decorative and also carries a caption.`,
          "A captioned image is being described to the reader, which is the opposite of decorative.",
          "Keep the caption and write real alt text, or drop both.",
        ]);
      }

      /* RULE 2 — the box. Explicit attributes win; a local file is measured;
         a remote one owes the numbers. */
      let width = positiveInteger(getString(image, "width"));
      let height = positiveInteger(getString(image, "height"));

      if (width === null || height === null) {
        const remote = isAbsoluteUrl(src);
        const resolved = remote
          ? { path: undefined, tried: [] }
          : resolveLocalSrc(src, file, options);
        const size =
          probe && resolved.path !== undefined ? probeImageSizeCached(resolved.path) : null;

        if (size === null) {
          refuse(file, image, "blocks:figure:dimensions-required", [
            `This image (src: ${src}) has no width and height, and they could not be measured from the file.`,
            "Without them the browser cannot reserve the image's box, so the page reflows when it decodes — and layout shift is unfixable at render time.",
            remote
              ? 'It is a remote URL, and this plugin will never fetch one at build time: a build that reaches out depends on somebody else\'s uptime, fails offline, and pings a third party on every rebuild. Pass the real intrinsic pixel size explicitly (width="…" height="…").'
              : !probe
                ? "Probing is turned off, so every image owes explicit width and height."
                : resolved.path === undefined
                  ? `The file was not found. Looked at: ${resolved.tried.join(", ") || "(nowhere — the src resolved to no path)"}. Point resolveFrom at the directory this src resolves under, or pass the intrinsic pixel size explicitly.`
                  : `The file was found (${resolved.path}) but its header could not be read: this measures ${PROBEABLE_FORMATS}. Pass the intrinsic pixel size explicitly.`,
          ]);
        }

        width = width ?? size.width;
        height = height ?? size.height;
      }

      const srcset = getString(image, "srcset");
      const sizes = getString(image, "sizes");
      if (srcset !== undefined) assertResponsive(file, image, srcset, sizes);

      const size = getString(image, ATTR_SIZE) ?? "column";
      if (!SIZES.includes(size as FigureSize)) {
        refuse(file, image, "blocks:figure:size", [
          `${ATTR_SIZE}="${size}" is not "column", "wide", or "bleed".`,
          "Anything else silently renders at the reading measure while reading as if it had done something.",
        ]);
      }

      const frame = getString(image, ATTR_FRAME) ?? "raised";
      if (!FRAMES.includes(frame as FigureFrame)) {
        refuse(file, image, "blocks:figure:frame", [
          `${ATTR_FRAME}="${frame}" is not "raised", "plain", or "hairline".`,
          "Anything else silently renders the raised default while reading as if it had done something.",
        ]);
      }

      const priority = hasProperty(image, ATTR_PRIORITY) || getString(image, "loading") === "eager";

      /* The <img>'s attributes, in the order the Astro skin emits them, so
         the two paths' output can be compared as strings rather than as
         opinions. */
      const media = element("img", {
        className: ["blocks-figure__media", ...classNames(image).filter((n) => n !== "")],
        "data-blocks-part": "figure-media",
        src,
        srcset,
        sizes,
        alt: decorative ? "" : (alt ?? ""),
        role: decorative ? "presentation" : undefined,
        width,
        height,
        loading: priority ? "eager" : "lazy",
        decoding: priority ? undefined : "async",
        fetchpriority: priority ? "high" : undefined,
      });

      /* Everything the pipeline put on the image that this plugin does not
         own travels with it (a highlighter's data-*, an id, a style). The
         kit's own authoring attributes are consumed, not served.

         Both sides of the comparison are canonicalised first, and the write
         goes through setProperty, because `media` was built by element() —
         which normalises through propertyKey, so `srcset` is already stored
         as `srcSet` and a raw `"srcset" in media.properties` is false. Copied
         raw, the incoming spelling would land BESIDE the one already written
         and the attribute would serialise twice: the ProsePre defect
         (DECISIONS-recorded — browsers keep whichever the serializer wrote
         first) reproduced at pipeline level, on `srcset`/`srcSet` and
         `fetchpriority`/`fetchPriority` alike. */
      for (const [key, value] of Object.entries(image.properties)) {
        const canonical = propertyKey(key);
        /* The classes were merged into the new bag already, under either
           spelling. */
        if (canonical === "className") continue;
        if (canonical in media.properties) continue;
        setProperty(media, key, value);
      }
      for (const consumed of [ATTR_CAPTION, ATTR_SIZE, ATTR_FRAME, ATTR_PRIORITY]) {
        removeProperty(media, consumed);
      }
      if (!keepTitle && caption === "title") removeProperty(media, "title");

      const children: ElementContent[] = [];
      if (standalone.wrapper === image) {
        children.push(media);
      } else {
        /* A linked image: the author's anchor stays, with the upgraded image
           swapped in where the old one was. In place rather than as the
           anchor's whole child list, because another pass may already have
           put something in there that belongs to the LINK — rehypeProse's
           new-tab note and glyph — and replacing the array wholesale would
           delete the visible and the announced halves of a warning the
           document already made. */
        replaceChild(standalone.wrapper, image, media);
        children.push(standalone.wrapper);
      }

      if (captionText !== undefined && captionText.trim() !== "") {
        children.push(
          element(
            "figcaption",
            {
              className: ["blocks-figure__caption"],
              "data-blocks-part": "figure-caption",
            },
            [{ type: "text", value: captionText }],
          ),
        );
      }

      const figure = element(
        "figure",
        {
          className: [
            "blocks-figure",
            ...(size !== "column" ? [`is-${size}`] : []),
            ...(frame !== "raised" ? [`is-frame-${frame}`] : []),
            ...extraClasses,
          ],
          "data-blocks-part": "figure",
        },
        children,
      );
      figure.position = standalone.subject.position;

      upgrades.push({ standalone, figure });
    };

    walk(tree, []);

    for (const { standalone, figure } of upgrades) {
      const index = standalone.container.children.indexOf(standalone.subject as never);
      if (index === -1) continue;
      standalone.container.children[index] = figure as never;
    }
  };
};

/** The `data-*` attributes an authoring layer can put on an image to reach
    this plugin's options, exported so @blocks-md/remark (and any consumer
    writing their own directive) writes the same names. */
export const figureAttributes = {
  caption: ATTR_CAPTION,
  size: ATTR_SIZE,
  frame: ATTR_FRAME,
  priority: ATTR_PRIORITY,
} as const;
