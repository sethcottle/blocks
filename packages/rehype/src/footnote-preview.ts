/*
  blocks — rehypeFootnotePreview: the GFM footnote output every remark-gfm
  pipeline already emits, upgraded to the footnote-preview markup contract at
  build time.

  WHAT IT CHANGES, and why each half is worth a plugin.

  1. THE NAMING PASS MOVES INTO THE DOCUMENT. Both GFM pipelines emit a
     reference whose accessible name is the bare number:

       <a href="#user-content-fn-1" id="user-content-fnref-1"
          data-footnote-ref aria-describedby="footnote-label">1</a>

     "1, link" tells a screen-reader user nothing. The shipped behavior fixes
     it at runtime by inserting a visually hidden span — document text rather
     than an aria-label, so it survives machine translation (conventions §5).
     Doing it HERE means the name is in the served HTML: it is correct for a
     reader whose bundle never arrived, correct with JavaScript off, correct
     in the version a search engine or a reader-mode extension sees, and
     correct in the document's own language rather than in whatever language
     the bundle was configured with.

     That this is legal at build time is DECISIONS.md entry 7's own argument,
     applied one step earlier: "Footnote 1" names what the link ALREADY is —
     a link to footnote 1 — not a behaviour, so it cannot outlive one. The
     invariant it would violate (conventions §1.2, names rewritten only after
     the intercept attaches) is about controls whose name promises an
     interaction. This promises nothing.

  2. IT CLAIMS THE READY MARK, so the runtime does not do the work twice.
     @blocks-md/core/behaviors/footnote-preview skips any reference or notes
     section carrying `data-blocks-ready`, by construction (its enhance() is
     idempotent through that attribute, never through module state). A
     reference this plugin has named is therefore left alone by the runtime,
     which goes on to install the preview panel and nothing else. Without the
     mark the runtime would prepend a SECOND hidden span and the reference
     would announce "Footnote Footnote 1" — so the mark is not an
     optimisation, it is the coupling.

  CONSEQUENCE WORTH KNOWING: the strings surface moves with the pass. A page
  whose references were named here cannot be re-named by the runtime's
  `strings` option (it never touches them again), so translations are
  configured on this plugin. That is the right place for them — the pipeline
  knows the document's language, and a bundled script cannot receive server
  props.

  WHAT IT DOES NOT DO: it renders no panel, no trigger, and no attribute doing
  nothing. Everything visible about the preview is still created by the
  runtime at the moment behaviour exists to answer it.
*/

import type { Element, Root } from "hast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { mergeStrings, refuse, report, type Severity } from "./util/guard.ts";
import {
  classNames,
  collectIds,
  getString,
  hasProperty,
  hiddenSpan,
  isElement,
  removeProperty,
  setClassNames,
  setProperty,
  textOf,
} from "./util/hast.ts";

/** Every human-readable string this plugin can put into a document. */
export interface FootnotePreviewStrings {
  /**
   * Visually hidden text inserted into each reference BEFORE the visible
   * number, so "1" announces as "Footnote 1". Include the trailing space —
   * it is what separates the words in the accessible name.
   */
  referencePrefix: string;
  /**
   * Visually hidden text inserted AFTER the number, for languages that
   * postfix the noun. Empty by default.
   */
  referenceSuffix: string;
}

export const defaultFootnotePreviewStrings: FootnotePreviewStrings = {
  referencePrefix: "Footnote ",
  referenceSuffix: "",
};

export interface RehypeFootnotePreviewOptions {
  /** Overrides for the English defaults (conventions §6). */
  strings?: Partial<FootnotePreviewStrings>;
  /**
   * Class applied to the injected name spans. The kit's own utility from
   * base.css by default; the component stylesheet also restates the hidden
   * treatment on the span's `data-blocks-part`, so partial adoption of the
   * core styles cannot make the name visible.
   */
  visuallyHiddenClass?: string;
  /**
   * What to do about a reference whose note is not in this document —
   * a backref/definition id mismatch, hand-written footnote HTML colliding
   * with the generated ids, or a `clobberPrefix` configured on one side only.
   * The reader gets a link that jumps nowhere.
   *
   * `"error"` (default) refuses the build. `"warn"` reports and continues,
   * which is what a pipeline rendering an EXCERPT wants: the notes section
   * lives on the full page and is genuinely absent from this fragment.
   */
  onOrphanReference?: Severity;
  /**
   * Strip the class the pipeline puts on the generated "Footnotes" heading
   * (`sr-only` by default), so nothing can hide it.
   *
   * Off by default, because removing a class a consumer's CSS may select is
   * not a thing a plugin should do unasked. Turn it on to close the trap the
   * component's doc names: the stylesheet un-hides that heading, but an
   * UNLAYERED `.sr-only` utility — which Tailwind projects have — beats a
   * layered rule, so the heading vanishes for sighted readers while still
   * announcing to screen readers. That asymmetry is the exact thing the
   * visible heading exists to prevent, and a class that is not in the
   * document cannot be matched by any cascade.
   */
  unhideHeading?: boolean | string;
}

/** The pipeline's own attributes — the rendering contract, not ours. */
const REFERENCE = "data-footnote-ref";
const BACKREF = "data-footnote-backref";
const FOOTNOTES = "data-footnotes";
const READY = "data-blocks-ready";

interface Resolved {
  strings: FootnotePreviewStrings;
  visuallyHiddenClass: string;
  onOrphanReference: Severity;
  unhideHeading: string | null;
}

function resolve(options: RehypeFootnotePreviewOptions): Resolved {
  const unhide = options.unhideHeading ?? false;
  const strings = mergeStrings(defaultFootnotePreviewStrings, options.strings);

  /*
    Blanking BOTH halves of the name is refused at construction, the way
    rehypeTabs refuses a blank codeGroupLabel: this pass does not merely fail
    to add a name in that configuration, it takes the pipeline's
    aria-describedby away and claims data-blocks-ready, which is the coupling
    that tells the runtime the reference is already named. The reference then
    announces as the bare number "1" with no context and no runtime left to
    fix it — strictly worse than not running the plugin at all. One side may
    be blank (English postfixes nothing; other languages prefix nothing), but
    not both.
  */
  if (strings.referencePrefix.trim() === "" && strings.referenceSuffix.trim() === "") {
    throw new TypeError(
      "[@blocks-md/rehype] rehypeFootnotePreview: strings.referencePrefix and strings.referenceSuffix cannot both be blank. Together they are the reference's accessible name — without them a footnote link announces as the bare number, and this plugin has already removed the pipeline's aria-describedby and marked the reference data-blocks-ready, so the runtime will not name it either. Translate one of them rather than emptying both.",
    );
  }

  return {
    strings,
    visuallyHiddenClass: options.visuallyHiddenClass ?? "blocks-visually-hidden",
    onOrphanReference: options.onOrphanReference ?? "error",
    unhideHeading: unhide === false ? null : unhide === true ? "sr-only" : unhide,
  };
}

/** The id an in-document href points at, or `undefined` for anything else. */
function fragmentOf(href: string | undefined): string | undefined {
  if (href === undefined || !href.startsWith("#")) return undefined;
  const raw = href.slice(1);
  if (raw === "") return undefined;
  try {
    return decodeURIComponent(raw);
  } catch {
    /* A malformed escape is not an id the pipeline wrote. Compare it raw and
       let the lookup fail honestly. */
    return raw;
  }
}

function nameReference(reference: Element, config: Resolved, file: VFile): void {
  if (hasProperty(reference, READY)) return;

  setProperty(reference, "data-blocks-part", "footnote-preview-ref");

  const marker = textOf(reference).trim();

  if (marker === "") {
    /* A reference with no visible text cannot be named, and it cannot be
       clicked either — there is nothing to click. It is not a shape either
       GFM pipeline produces, so reaching it means the tree was edited past
       them. */
    refuse(file, reference, "blocks:footnote-preview:empty-reference", [
      "A footnote reference has no text, so it has no visible label, no accessible name, and nothing a pointer can hit.",
      "It is not a shape remark-gfm emits: check any plugin that rewrites footnote references before this one.",
    ]);
  }

  /* Stored BEFORE the spans go in, because the runtime reads it back to
     caption the panel and by then textContent would say "Footnote 1". */
  setProperty(reference, "data-blocks-footnote-marker", marker);

  if (config.strings.referencePrefix !== "") {
    reference.children.unshift(
      hiddenSpan(config.visuallyHiddenClass, config.strings.referencePrefix, {
        "data-blocks-part": "footnote-preview-ref-label",
      }),
    );
  }
  if (config.strings.referenceSuffix !== "") {
    reference.children.push(
      hiddenSpan(config.visuallyHiddenClass, config.strings.referenceSuffix, {
        "data-blocks-part": "footnote-preview-ref-label",
      }),
    );
  }

  /* The generated description pointed at the "Footnotes" heading purely to
     give a bare number some context. Keeping it now would announce
     "Footnote 1, Footnotes". */
  removeProperty(reference, "aria-describedby");
  setProperty(reference, READY, "true");
}

/** Stamps the theming parts on the notes section the pipeline generated. */
function stampNotes(section: Element, config: Resolved): void {
  if (hasProperty(section, READY)) return;

  setProperty(section, "data-blocks-part", "footnote-preview-notes");

  for (const child of section.children) {
    if (!isElement(child)) continue;
    if (/^h[1-6]$/.test(child.tagName)) {
      setProperty(child, "data-blocks-part", "footnote-preview-label");
      if (config.unhideHeading !== null) {
        const kept = classNames(child).filter((name) => name !== config.unhideHeading);
        setClassNames(child, kept);
      }
    }
    if (child.tagName === "ol") {
      setProperty(child, "data-blocks-part", "footnote-preview-list");
      for (const item of child.children) {
        if (isElement(item, "li") && hasProperty(item, "id")) {
          setProperty(item, "data-blocks-part", "footnote-preview-note");
        }
      }
    }
  }

  visit(section, "element", (node: Element) => {
    if (hasProperty(node, BACKREF)) {
      setProperty(node, "data-blocks-part", "footnote-preview-backref");
    }
  });

  setProperty(section, READY, "true");
}

/**
 * Upgrades remark-gfm footnote output to the footnote-preview served markup.
 *
 * Idempotent: everything it touches is marked `data-blocks-ready`, and the
 * marked nodes are skipped — by this plugin on a second run, and by
 * @blocks-md/core/behaviors/footnote-preview in the browser.
 */
export const rehypeFootnotePreview: Plugin<[RehypeFootnotePreviewOptions?], Root> = (
  options = {},
) => {
  const config = resolve(options);

  return (tree: Root, file: VFile): void => {
    const references: Element[] = [];
    const sections: Element[] = [];

    visit(tree, "element", (node: Element) => {
      if (node.tagName === "a" && hasProperty(node, REFERENCE)) references.push(node);
      if (node.tagName === "section" && hasProperty(node, FOOTNOTES)) sections.push(node);
    });

    if (references.length === 0 && sections.length === 0) return;

    /* One id map for both guards below, built before anything is rewritten
       so a duplicate reported by line number still points at the source — at
       the SECOND element carrying the id, which is the collision itself. The
       first carrier is usually legitimate (the pipeline's own note); the one
       that arrived after it is the one an author has to move. */
    const ids = collectIds(tree);

    for (const [id, carriers] of ids) {
      const count = carriers.length;
      if (count < 2) continue;
      if (!/^(user-content-)?fn(ref)?-/.test(id)) continue;
      refuse(file, carriers[1] ?? carriers[0], "blocks:footnote-preview:duplicate-id", [
        `The footnote id "${id}" appears ${count} times in this document.`,
        "Two elements with one id means every jump to it lands on whichever the browser found first, so half the footnote round trips go to the wrong note.",
        "It happens when hand-written footnote HTML collides with the generated list, or when two documents are concatenated after rendering: give the hand-written ids a prefix of their own, or let the pipeline generate all of them.",
      ]);
    }

    for (const reference of references) {
      const target = fragmentOf(getString(reference, "href"));
      if (target !== undefined && ids.has(target)) continue;

      report(
        config.onOrphanReference,
        file,
        reference,
        "blocks:footnote-preview:orphan-reference",
        [
          `A footnote reference points at "${getString(reference, "href") ?? "(no href)"}", which is not in this document.`,
          "The reader gets a link that jumps nowhere, and the preview panel has no note to show.",
          "It happens when hand-written footnote markup disagrees with the generated ids, or when mdast-util-to-hast's clobberPrefix is configured on one side only.",
          'If this document is an excerpt whose notes are rendered elsewhere, set onOrphanReference: "warn".',
        ],
      );
    }

    for (const reference of references) nameReference(reference, config, file);
    for (const section of sections) stampNotes(section, config);
  };
};
