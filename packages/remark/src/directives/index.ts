/*
  remarkBlocks — the kit's authoring surface for plain markdown.

  WHAT THIS IS FOR. Every component in blocks has two authoring paths: a
  component (`.astro`/`.mdx`) and hand-written HTML for pipelines that have
  no component layer. The second path works — the components' own docs carry
  the copy blocks and the guards refuse a trimmed one — but it asks an author
  mid-sentence to paste forty lines of markup with an inlined SVG in it. This
  plugin is the third path: five directives that compile to exactly those
  bytes, so a markdown file gets the kit without a component runtime and
  without a copy-paste ritual.

  WHICH COMPONENTS EARN A DIRECTIVE, and why the rest do not. The line is not
  "which ones would be nice"; it is which ones a directive can render
  CORRECTLY and COMPLETELY:

  - The five here — callout, disclosure, tabs/tab, outcome, pull-quote —
    are static, served-complete blocks whose entire input is prose plus a
    handful of short strings, and whose build guards are re-implementable in
    a plugin. Nothing about them is a build-time fact about a file.
  - figure, gallery, carousel, video, embed, narration, lightbox,
    before-after, annotated-image are file-backed media. Their guards are
    about facts only a build can learn: intrinsic pixel dimensions (a build
    error to omit, because without them the page reflows when the image
    decodes), a captions track, an ffprobe result, a self-hosted poster. A
    directive that asked an author to retype `1600 900` into their prose
    would be a second authoring surface for the same component and a second
    place for the number to be wrong. Those belong to `@blocks-md/rehype`,
    which reads the files.
  - footnote-preview, prose (table/pre/link) upgrade what the pipeline
    already emits from ordinary markdown syntax. They need no new syntax at
    all — a directive would be a worse way to write `[^1]` — so they are
    rehype upgrades, and this package guards them with lint rules instead.
  - breadcrumbs, page-nav, table-of-contents, link-list, meta-list,
    product-shelf take arrays of records. The only way to express a record
    array in directive attributes is one nested directive per row, which is
    a data format wearing prose syntax; that data belongs in frontmatter or
    the page template.
  - call-to-action, product-card, subscribe are the conversion components
    (DECISIONS entry 17). Their guards are about POSITION and RELATIONSHIP —
    a disclosure that must be the first element in the card and the link's
    `aria-describedby` target, gated content that must be absent from the
    DOM rather than hidden in it — and the copy is whole sentences, which in
    a leaf directive would be quoted attribute strings where markdown does
    not run. `<Subscribe variant="unlock">` already refuses the hand-written
    markdown path outright, for a reason a directive cannot fix: a markdown
    body has already been rendered by the time anything reads it.
  - playground is refused in markdown by DECISIONS entry 13 (srcdoc escaping
    is a machine's job, and dropping the served preview would gut the no-JS
    state).

  UNKNOWN NAMES AND UNKNOWN ATTRIBUTES ARE ERRORS. A directive nobody
  handles does not disappear — mdast-util-to-hast renders it as a bare
  `<div>` — so `:::calout{type=note}` ships a box with no icon, no word, and
  no border: the colour-only callout the component exists to refuse, arrived
  at by a typo. Every refusal names the file, the line, the column, and
  prints what to type instead.

  TEXT DIRECTIVES ARE LEFT ALONE unless they name one of the kit's
  components, and that is deliberate rather than lax. `:hover`, `:focus-visible`
  and `:where` are text directives as far as remark-directive is concerned,
  and a kit whose own documentation is markdown cannot refuse the word
  `:hover` in a sentence. Block and line directives (`:::name`, `::name`)
  are unambiguous — nobody types one by accident — so there the refusal
  stands.
*/

import type { Parent, Root, RootContent } from "mdast";
import remarkDirective from "remark-directive";
import type { Plugin } from "unified";
import type { VFile } from "vfile";

/* Reading the raw source is a lint-layer utility, but the question "does
   this page hand-write a tab set" is the compiler's too — one masking
   implementation, not two that could disagree about what a fence hides. */
import { maskCode, sourceOf } from "../lint/source.ts";
import { blocksError } from "../message.ts";
import { closest } from "./attributes.ts";
import { compileCallout } from "./callout.ts";
import { compileDisclosure } from "./disclosure.ts";
import { duplicateIds, refuseDuplicateId } from "./ids.ts";
import type { BlocksDirective } from "./nodes.ts";
import { compileOutcome } from "./outcome.ts";
import { compilePullQuote } from "./pull-quote.ts";
import {
  compileTabs,
  isStrayFence,
  refuseNestedTabs,
  refuseOrphanTab,
  refuseStrayFence,
} from "./tabs.ts";

export interface RemarkBlocksOptions {
  /**
   * Directive names another plugin in this pipeline owns.
   *
   * The default is refusal, because an unhandled directive renders as an
   * anonymous `<div>` and nothing says so. Pipelines that also run, say, a
   * `:::youtube` plugin AFTER this one list its names here.
   */
  ignore?: readonly string[] | undefined;
}

/** What each directive compiles to. */
const COMPILERS: Record<string, (file: VFile, node: BlocksDirective) => RootContent> = {
  callout: compileCallout,
  disclosure: compileDisclosure,
  tabs: compileTabs,
  outcome: compileOutcome,
  "pull-quote": compilePullQuote,
};

/** Directive names, plus the one that is only legal inside another. */
export const DIRECTIVE_NAMES = [...Object.keys(COMPILERS), "tab"].sort();

/**
 * Components that deliberately have no directive, and where their authoring
 * surface actually is. Printed when somebody reaches for one, because "there
 * is no `:::figure`" on its own is a dead end and this is a signpost.
 */
const NO_DIRECTIVE: Record<string, string> = {
  figure:
    "markdown images become figures through `rehypeFigure` in `@blocks-md/rehype`, which probes the file for the intrinsic dimensions a directive would make you retype",
  image:
    "markdown images become figures through `rehypeFigure` in `@blocks-md/rehype`, which probes the file for the intrinsic dimensions a directive would make you retype",
  gallery:
    "use `<Gallery>` — a gallery is a set of files with dimensions, which a build reads and prose cannot carry",
  carousel:
    "use `<Carousel>` — its images are files with dimensions, which a build reads and prose cannot carry",
  video:
    "use `<Video>` — the build refuses a video that has neither a captions track nor a typed silent claim, and that check needs the file",
  embed: "use `<Embed>` — the consent facade derives and validates the provider URL at build time",
  narration: "use `<Narration>` — the player is built around a real audio file",
  lightbox: "zoom is stamped onto a figure by `rehypeLightbox` in `@blocks-md/rehype`",
  footnote:
    "footnotes are ordinary markdown — write `[^1]` and `[^1]: the note`, and `rehypeFootnotePreview` upgrades what the pipeline emits",
  table:
    "write a markdown table; `rehypeProse` wraps it, and the caption rule is a lint rule in this package",
  playground:
    "use `<Playground>` — DECISIONS entry 13 refuses a hand-written markdown form, because escaping `srcdoc` is a machine's job",
  subscribe:
    "use `<Subscribe>` — a form needs an endpoint, and the unlock variant cannot be rendered from a markdown body at all",
  "product-card":
    "use `<ProductCard>` — the disclosure's position and its `aria-describedby` link are build-guarded",
  "call-to-action":
    "use `<CallToAction>` — its heading and sentence are string props, which is what keeps one focusable element per card",
};

/** What this file recorded about the document, for the page template. */
export interface BlocksFileData {
  /**
   * Kit components this document uses, alphabetical.
   *
   * Directives this file compiled, PLUS `tabs` when the document hand-writes
   * `<blocks-tabs>` markup (see `handWrittenTabs`). A component whose markup
   * an author pasted is a component the page uses, and a list that said
   * otherwise would send a consumer's stylesheet and behaviour loading down
   * the same hole.
   */
  components: string[];
  /**
   * The components in this document that need a client runtime, so a page
   * with no tab set in it ships none of the tabs behaviour. Read from the
   * source rather than guessed — the question `assertTabsSource` answers on
   * the Astro side, and it is answered here the same way, on the same bytes.
   */
  runtime: string[];
}

declare module "vfile" {
  interface DataMap {
    blocks: BlocksFileData;
  }
}

/** Components whose behaviour has to reach the page for the widget to exist. */
const NEEDS_RUNTIME = new Set(["tabs"]);

function isDirective(node: RootContent): node is BlocksDirective {
  return (
    node.type === "containerDirective" ||
    node.type === "leafDirective" ||
    node.type === "textDirective"
  );
}

function isParent(node: RootContent): boolean {
  return "children" in node && Array.isArray((node as Parent).children);
}

/** Whether a node is the tab set that owns the panels directly inside it. */
function isTabsDirective(node: RootContent): boolean {
  return node.type === "containerDirective" && node.name === "tabs";
}

/** `assertTabsSource`'s own test, and `blocks:tabs-structure`'s. No `g` flag: `test` on a global regex carries `lastIndex` between calls. */
const TABS_ELEMENT = /<blocks-tabs\b/;

/**
 * Whether the document hand-writes a tab set instead of using `::::tabs`.
 *
 * WHY THIS EXISTS AT ALL. `runtime` is the list a consumer loads behaviours
 * from — the README's own instruction is "load `@blocks-md/core/behaviors/tabs`
 * only when `runtime` includes `tabs`" — and a document that pastes the
 * `<blocks-tabs>` copy block out of docs/components/tabs.md uses no directive,
 * so a count of compiled directives said `[]`. A consumer following the
 * recipe then shipped a served-only tab set with no error anywhere: the
 * served document is complete by design (DECISIONS entry 4), so the page
 * even looks intentional. That is DECISIONS entry 9's failure mode exactly,
 * and the fix is the same shape — say out loud what needs a runtime.
 *
 * The test is `assertTabsSource`'s own (`/<blocks-tabs\b/`), run on masked
 * source so a documented copy block inside a fence does not opt a page in —
 * the same masking `blocks:tabs-structure` reads the hand-written form with.
 */
function handWrittenTabs(tree: Root, file: VFile): boolean {
  /* Cheap gate first: masking walks the tree, and almost every document has
     no `<blocks-tabs>` in it at all. Masking only ever removes matches, so a
     source with none has none afterwards either. */
  if (!TABS_ELEMENT.test(sourceOf(file))) return false;
  return TABS_ELEMENT.test(maskCode(tree, file));
}

/** A paragraph that is nothing but a leftover directive fence. */
function strayFence(node: RootContent): boolean {
  if (node.type !== "paragraph" || node.children.length !== 1) return false;
  const only = node.children[0];
  return only !== undefined && only.type === "text" && isStrayFence(only.value);
}

export function refuseUnknown(file: VFile, node: BlocksDirective): never {
  const signpost = NO_DIRECTIVE[node.name];
  if (signpost) {
    blocksError(file, node, [
      `There is no \`${node.name}\` directive in @blocks-md/remark, on purpose:`,
      `${signpost}.`,
      "See docs/packages/remark.md for the whole list and the reasoning.",
    ]);
  }

  const guess = closest(node.name, DIRECTIVE_NAMES);
  blocksError(file, node, [
    `\`${node.name}\` is not a blocks directive.`,
    guess ? `Did you mean \`${guess}\`?` : "",
    `This package compiles ${DIRECTIVE_NAMES.map((name) => `\`${name}\``).join(", ")}.`,
    "An unhandled directive is not skipped — it renders as an anonymous `<div>` with your content inside it and nothing anywhere saying so.",
    "If another plugin in this pipeline owns this name, list it in `remarkBlocks`'s `ignore` option.",
  ]);
}

/**
 * The plugin.
 *
 * It adds `remark-directive` itself so a consumer's chain is one `.use()`
 * rather than two in the right order. unified de-duplicates plugins by
 * identity, so a pipeline that also adds `remark-directive` explicitly —
 * the common case when another directive plugin is in play — ends up with
 * exactly one copy of the syntax extension.
 */
const remarkBlocks: Plugin<[RemarkBlocksOptions?], Root> = function remarkBlocks(options) {
  const ignore = new Set(options?.ignore ?? []);
  this.use(remarkDirective);

  return (tree: Root, file: VFile) => {
    const used = new Set<string>();

    /* An id claimed twice is a document-level fault, so it is answered by a
       document-level pass rather than by a compiler that only ever sees one
       node. READ HERE, REFUSED AFTER THE WALK: read here because the walk
       replaces the directive nodes it compiles, and refused after it because
       a per-node fault is the more urgent one — a block with an invented
       `type` does not render at all, while a block with a borrowed id
       renders and is merely unreachable. */
    const conflicts = duplicateIds(tree, DIRECTIVE_NAMES, ignore);

    const handWritten = handWrittenTabs(tree, file);

    const walk = (parent: Parent, inTabs: boolean, insideTabs: boolean): void => {
      for (let index = 0; index < parent.children.length; index += 1) {
        const child = parent.children[index];
        if (child === undefined) continue;

        /* Depth first: a callout inside a tab is compiled before the tab
           set claims it, so the panel receives finished markup. */
        if (isParent(child)) {
          walk(child as Parent, isTabsDirective(child), insideTabs || isTabsDirective(child));
        }

        if (strayFence(child)) refuseStrayFence(file, child);
        if (!isDirective(child)) continue;

        /* Nesting is a walker question rather than a compiler one: a set
           only ever sees its own direct children, and the shape that gets
           written is a set inside a PANEL, one generation further down. */
        if (child.name === "tabs" && insideTabs) refuseNestedTabs(file, child);

        /* Panels belong to their set, which compiles them itself so it can
           count them and refuse a set of one. */
        if (child.name === "tab" && inTabs) continue;
        if (child.name === "tab") refuseOrphanTab(file, child);

        if (ignore.has(child.name)) continue;

        const compile = COMPILERS[child.name];
        if (compile === undefined) {
          /* Inline directives are left to the rest of the ecosystem unless
             they name one of ours — `:hover` in a sentence about CSS is a
             text directive, and refusing it would refuse ordinary prose. */
          if (child.type === "textDirective") continue;
          refuseUnknown(file, child);
        }

        used.add(child.name);
        parent.children[index] = compile(file, child);
      }
    };

    walk(tree, false, false);

    const conflict = conflicts[0];
    if (conflict) refuseDuplicateId(file, conflict);

    if (handWritten) used.add("tabs");

    const components = [...used].sort();
    file.data.blocks = {
      components,
      runtime: components.filter((name) => NEEDS_RUNTIME.has(name)),
    };
  };
};

export { remarkBlocks };
