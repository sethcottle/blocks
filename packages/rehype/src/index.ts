/*
  @blocks-md/rehype — the HTML-level upgrade plugins.

  Five plugins that turn what a markdown pipeline emits into blocks served
  markup. The kit's components are complete WITHOUT JavaScript by contract, so
  these are safe on any static site: what they add is HTML, not behaviour, and
  the behaviour that upgrades it further (the preview panel, the tablist, the
  lightbox dialog, the conditional tab stop) is installed by
  @blocks-md/core when — and only when — a page imports it.

  THE ORDER THEY GO IN, and why. Every plugin ignores nodes another has
  already upgraded — and recognises what another has ADDED, which is the half
  that has to be maintained deliberately: rehypeProse annotates a link by
  putting children inside the anchor, and rehypeFigure counts an anchor's
  children to decide whether an image is standalone, so it skips the two parts
  that annotation adds. Without that, prose-before-figure silently lost both
  the figure upgrade and the intrinsic-dimensions refusal. The pipeline test
  asserts the two orders produce the same document. So no order is *broken*;
  this one produces the most:

    .use(rehypeFootnotePreview)   // touches only footnote refs and notes
    .use(rehypeTabs)              // groups fences before anything wraps them
    .use(rehypeFigure)            // paragraphs of images become figures
    .use(rehypeLightbox)          // stamps the figures rehypeFigure built
    .use(rehypeProse)             // hardens everything left, including the
                                  // code blocks now inside tab panels

  rehypeLightbox after rehypeFigure because it stamps figures. rehypeTabs
  before rehypeProse because a run of bare <pre> elements is easier to reason
  about than a run of wrappers (it handles both, but only one of those two
  orders is worth documenting). rehypeProse last because it is the pass that
  hardens whatever the others produced.

  EVERY REFUSAL IS A BUILD ERROR WITH A CORRECTIVE MESSAGE (conventions §8),
  raised through `file.fail`, so a unified reporter prints the file, the line,
  the fix, and a `ruleId` you can grep: `blocks:figure:alt-required`,
  `blocks:tabs:one-panel`, `blocks:lightbox:no-alt-no-zoom`,
  `blocks:prose:table-unnamed`, and the rest.
*/

export {
  type FigureFrame,
  type FigureSize,
  figureAttributes,
  type RehypeFigureOptions,
  rehypeFigure,
} from "./figure.ts";
export {
  defaultFootnotePreviewStrings,
  type FootnotePreviewStrings,
  type RehypeFootnotePreviewOptions,
  rehypeFootnotePreview,
} from "./footnote-preview.ts";

export {
  type LightboxFit,
  type LightboxRuntimeOptions,
  type LightboxWheel,
  type RehypeLightboxOptions,
  rehypeLightbox,
} from "./lightbox.ts";
export {
  defaultProseStrings,
  type ProseStrings,
  proseAttributes,
  type RehypeProseOptions,
  rehypeProse,
} from "./prose.ts";
export {
  codeLanguageOf,
  defaultTabsStrings,
  type RehypeTabsOptions,
  type RehypeTabsStrings,
  rehypeTabs,
} from "./tabs.ts";
export type { Severity } from "./util/guard.ts";
export {
  clearImageSizeCache,
  type ImageSize,
  PROBEABLE_FORMATS,
  probeImageSize,
} from "./util/image-size.ts";
/* The shared pieces a consumer may need to configure or extend the plugins,
   or to build their own pass on the same contracts. */
export { defaultLanguageNames, displayLanguage } from "./util/languages.ts";
export { displayHost, isExternalHref, isWebHref, type ProseLinkSite } from "./util/links.ts";
export type { SrcOptions, SrcResolver } from "./util/src.ts";
