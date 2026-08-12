/*
  blocks — rehypeProse: the wave-3 prose hardening, applied to whatever a
  markdown pipeline emits, for stacks that never reach an Astro component.

  Three passes, and the same three rules the components enforce:

  1. TABLES become named scroll regions. `overflow-x: auto` is what stops a
     wide table from widening the document (WCAG 1.4.10 reflow); it also
     creates a scroll container that, in engines which do not focus scrollers
     on their own, no keyboard user can reach (WCAG 2.1.1). And a data table
     that announces its shape without its subject — "table, 6 columns, 14
     rows" — teaches a screen-reader user everything except what it is a table
     of, so a table gets a name here or it does not build.

  2. CODE BLOCKS become named scroll regions too, named from their language
     through a template a translator can reorder, with the name as document
     text OUTSIDE the <pre> — inside, it would be copied with the code and
     pasted into somebody's terminal.

  3. LINKS that open a new tab say so, in both channels: hidden text inside
     the anchor (so it joins the accessible name and is announced as one
     phrase) and a visible glyph (so a sighted reader is told the same fact).
     New tabs are OFF by default (WCAG G200), and a link that already carries
     target="_blank" — written by an author, a CMS, or another plugin — is
     annotated regardless of that default.

  THE SERVED STATE IS THE SAFE SUPERSET; ENHANCEMENT SUBTRACTS (DECISIONS.md
  entry 16). The tab stop, `role="group"`, `aria-labelledby` and
  `aria-describedby` all ship in this HTML, and
  @blocks-md/core/behaviors/prose REMOVES them when the content fits — never
  while the scroller holds focus. The inverse would leave a reader whose
  script never arrived with an unreachable overflow scroller, which is the
  exact WCAG 2.1.1 failure the component exists to fix. A plugin that emitted
  the "clean" markup and let the runtime add the stop would be shipping that
  failure to everyone the runtime never reaches.

  THE NAME LIVES ONCE. The region is `aria-labelledby` the table's own
  `<caption>` or the code block's hidden name span — never a copy of the text
  in an `aria-label`. One piece of document text, two references, no drift,
  and machine translation reaches it because it IS the document.
*/

import type { Element, ElementContent, Parents, Root } from "hast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { idSequence, mergeStrings, refuse, type Severity } from "./util/guard.ts";
import {
  addClass,
  classNames,
  element,
  getString,
  hasClass,
  hasProperty,
  isElement,
  removeProperty,
  setProperty,
  textOf,
} from "./util/hast.ts";
import { codeName, defaultLanguageNames } from "./util/languages.ts";
import { isExternalHref, isWebHref, type ProseLinkSite } from "./util/links.ts";

export interface ProseStrings {
  /**
   * The operating hint for a scroll region, served as visually hidden
   * document text and referenced with `aria-describedby` while the region
   * actually overflows. `role="group"` says WHAT a reader has arrived at and
   * nothing about how to drive it.
   */
  scrollHint: string;
  /**
   * A code block's accessible name when its language is known. A whole
   * template rather than a suffix, so a translator controls word order.
   */
  codeName: string;
  /** The name for a code block with no language. */
  code: string;
  /**
   * The new-tab warning, rendered as visually hidden text INSIDE the anchor
   * so it joins the accessible name.
   *
   * THE LEADING SPACE IS LOAD BEARING and must survive translation: the
   * accessible name is the concatenation of the anchor's text nodes, and
   * several engines historically inserted no separator, so without it a
   * reader hears "littlelink.io(opens in a new tab)" as one word.
   */
  newTab: string;
}

export const defaultProseStrings: ProseStrings = {
  scrollHint: "Scrolls sideways. While it is focused, the arrow keys scroll it.",
  codeName: "{language} code",
  code: "Code",
  newTab: " (opens in a new tab)",
};

export interface RehypeProseOptions {
  /** Wrap tables. On by default. */
  tables?: boolean;
  /** Wrap and name code blocks. On by default. */
  code?: boolean;
  /** Annotate links. On by default. */
  links?: boolean;
  /** Overrides for the English defaults (conventions §6). */
  strings?: Partial<ProseStrings>;
  /** Extra or replacement language display names, merged over the kit's map. */
  languages?: Record<string, string>;
  /** The class the kit's visually-hidden utility ships under. */
  visuallyHiddenClass?: string;
  /** Prefix for the generated ids. Ids only have to be unique per document;
      the sequence is per file and deterministic, so built HTML stays
      byte-stable between builds. */
  idPrefix?: string;
  /**
   * Open EXTERNAL links in a new tab. Off by default (WCAG G200: open a new
   * window only when there is a reason to, and the reason is editorial). A
   * link that already carries `target="_blank"` is annotated either way.
   */
  newTab?: boolean;
  /** Draw the visible new-tab glyph. Defaults to on for links that open a new
      tab, off for links that do not. */
  mark?: boolean;
  /** What counts as "here" — an absolute URL, or `{ url, hosts }` when an
      alias or a subdomain is also this site. Host comparison is exact, and
      external is decided by PARSING (`https://example.com.evil.test/` is not
      `https://example.com`). */
  site?: string | ProseLinkSite;
  /**
   * What to do about a table with no name. `"error"` (default) refuses the
   * build; `"skip"` leaves the table unwrapped and unnamed, which is a
   * knowing choice a project makes once and lives with.
   */
  onUnnamedTable?: Extract<Severity, "error"> | "skip";
}

/** Where a name for a table comes from, when the table has no `<caption>`. */
const ATTR_CAPTION = "data-blocks-caption";
const ATTR_LABEL = "data-blocks-label";

/* --------------------------------------------------------------------------
   THE OPTION GUARDS

   Ported from registry/src/astro/prose/guards.ts (assertSiteUrl,
   assertProseText), because a rule enforced on only one of two authoring
   paths is not a rule — and this is the path where the values arrive from a
   config file, an env var, or a CMS field rather than from a typed prop.

   They throw a TypeError at CONSTRUCTION rather than refusing through
   `file.fail`, the way rehypeTabs refuses a blank codeGroupLabel: neither is
   a fact about any document, so neither has a line to point at, and failing
   once at `.use()` beats failing identically on every file in the build.
   -------------------------------------------------------------------------- */

function optionError(message: string): never {
  throw new TypeError(`[@blocks-md/rehype] rehypeProse: ${message}`);
}

/**
 * A string that ends up as an accessible name or a description has to say
 * something.
 *
 * A required option refuses an omission; nothing refuses an empty string
 * arriving from a content collection, and an empty `aria-describedby` target
 * is a promise of an explanation that never comes.
 */
function assertProseText(option: string, value: string, why: string): void {
  if (value.trim() === "") optionError(`strings.${option} cannot be blank. ${why}`);
}

/**
 * The configured site URL has to parse, because everything downstream of it
 * fails in the direction that looks fine.
 *
 * An unparseable value makes every absolute href external, which turns a whole
 * site's internal links into new-tab links announcing "(opens in a new tab)" —
 * a claim the document then keeps, wrongly, for every reader, and nobody
 * notices until somebody asks why the site keeps spawning windows.
 */
function assertSiteUrl(site: unknown): void {
  if (site === undefined || site === null || site === "") return;

  if (typeof site === "object") {
    const { url, hosts } = site as { url?: unknown; hosts?: unknown };
    if (hosts !== undefined) {
      if (!Array.isArray(hosts) || hosts.some((host) => typeof host !== "string")) {
        optionError(
          "site.hosts must be an array of host strings — the extra hosts that also count as this site, compared exactly (a site served as both example.com and www.example.com lists both).",
        );
      }
    }
    if (url === undefined || url === null || url === "") return;
    assertSiteUrl(url);
    return;
  }

  /* A non-string is refused rather than waved through. It arrives from the
     paths a type cannot see — a JSON config, an env var read into an object —
     and waving it through is the same silent failure as an unparseable
     string: no host, so every link is external. */
  if (typeof site !== "string") {
    optionError(
      `site is a ${typeof site}, not a string, so there is no URL to parse into a host. Every internal link would then be treated as external, and with newTab on, every one of them would open a new tab and announce it. Pass the origin as a string — site: "https://example.com" — or the { url, hosts } object whose url is one.`,
    );
  }

  try {
    new URL(site);
  } catch {
    optionError(
      `site: ${JSON.stringify(site)} is not an absolute URL, so it cannot be parsed into a host. Every internal link would then be treated as external, and with newTab on, every one of them would open a new tab and announce it. Write the origin in full, e.g. site: "https://example.com".`,
    );
  }
}

interface Resolved {
  strings: ProseStrings;
  languages: Record<string, string>;
  visuallyHiddenClass: string;
  nextId: () => string;
  newTab: boolean;
  mark: boolean | undefined;
  site: string | ProseLinkSite | undefined;
  onUnnamedTable: "error" | "skip";
}

/* --------------------------------------------------------------------------
   TABLES
   -------------------------------------------------------------------------- */

function wrapTable(table: Element, config: Resolved, file: VFile): Element | null {
  const uid = config.nextId();
  const captionId = `${uid}-caption`;
  const hintId = `${uid}-hint`;

  let caption = table.children.find((child): child is Element => isElement(child, "caption"));
  const captionText = getString(table, ATTR_CAPTION);
  const labelText = getString(table, ATTR_LABEL);

  const sources = [
    caption !== undefined ? "a <caption> element" : undefined,
    captionText !== undefined ? ATTR_CAPTION : undefined,
    labelText !== undefined ? ATTR_LABEL : undefined,
  ].filter((value): value is string => value !== undefined);

  if (sources.length > 1) {
    refuse(file, table, "blocks:prose:table-two-names", [
      `This table is named ${sources.length} times over (${sources.join(", ")}).`,
      "They are all the same element — one visible, one visually hidden — so setting more than one asks for two names that can disagree.",
      "Keep the one that is true: a caption a reader should see, or a label for assistive technology only.",
    ]);
  }

  const hidden = caption === undefined && labelText !== undefined;
  const name = caption !== undefined ? textOf(caption).trim() : (captionText ?? labelText ?? "");

  if (name === "") {
    if (config.onUnnamedTable === "skip") return null;
    refuse(file, table, "blocks:prose:table-unnamed", [
      "This table has no name.",
      "A screen-reader user who lands in an unnamed table hears its shape — 'table, 6 columns, 14 rows' — and learns everything except what it is a table of, and the scroll region around it borrows the table's name for its own, so without one the focusable wrapper announces nothing at all.",
      `Name it: a real <caption> as the table's first child, or ${ATTR_CAPTION}="…" (visible) / ${ATTR_LABEL}="…" (for assistive technology only) on the table, which an attribute or directive syntax can write.`,
      "Markdown table syntax cannot carry a caption, which is why this is refused rather than guessed at.",
    ]);
  }

  if (caption === undefined) {
    caption = element(
      "caption",
      {
        id: captionId,
        className: ["blocks-prose-table__caption", ...(hidden ? [config.visuallyHiddenClass] : [])],
        "data-blocks-part": "prose-table-caption",
      },
      [{ type: "text", value: name }],
    );
    table.children.unshift(caption);
  } else {
    /* An author's caption keeps its own id when it has one: somebody may
       already have linked to it. */
    if (!hasProperty(caption, "id")) setProperty(caption, "id", captionId);
    addClass(caption, "blocks-prose-table__caption");
    setProperty(caption, "data-blocks-part", "prose-table-caption");
  }

  const captionTarget = getString(caption, "id") ?? captionId;

  removeProperty(table, ATTR_CAPTION);
  removeProperty(table, ATTR_LABEL);
  addClass(table, "blocks-prose-table__table");
  setProperty(table, "data-blocks-part", "prose-table-table");

  const scroll = element(
    "div",
    {
      className: ["blocks-prose-table__scroll"],
      "data-blocks-part": "prose-table-scroll",
      "data-blocks-scroller": "",
      role: "group",
      tabIndex: 0,
      "aria-labelledby": captionTarget,
      "aria-describedby": hintId,
    },
    [table],
  );

  const hint = element(
    "span",
    {
      id: hintId,
      className: [config.visuallyHiddenClass],
      "data-blocks-part": "prose-table-hint",
      "data-blocks-scroll-hint": "",
    },
    [{ type: "text", value: config.strings.scrollHint }],
  );

  const wrapper = element(
    "blocks-prose-table",
    { className: ["blocks-prose-table"], "data-blocks-part": "prose-table" },
    [scroll, hint],
  );
  wrapper.position = table.position;
  return wrapper;
}

/* --------------------------------------------------------------------------
   CODE BLOCKS
   -------------------------------------------------------------------------- */

function languageOf(pre: Element): string | undefined {
  const declared = getString(pre, "data-language");
  if (declared !== undefined && declared.trim() !== "") return declared.trim();

  for (const child of pre.children) {
    if (!isElement(child, "code")) continue;
    for (const name of classNames(child)) {
      const match = /^(?:language|lang)-(.+)$/.exec(name);
      if (match?.[1] !== undefined && match[1] !== "") return match[1];
    }
  }
  return undefined;
}

function wrapPre(pre: Element, config: Resolved, file: VFile): Element {
  const uid = config.nextId();
  const nameId = `${uid}-name`;
  const hintId = `${uid}-hint`;

  /*
    Precedence, carried over from the ProsePre skin: an explicit label, then
    a name the pipeline already computed (an incoming aria-label — a pipeline
    that bothered to name a block knew something this plugin does not), then
    the language-derived one. An incoming aria-labelledby outranks all three,
    because it points at text that is already in the document.
  */
  const incomingLabelledBy = getString(pre, "aria-labelledby");
  const incomingLabel = getString(pre, "aria-label");
  const explicit = getString(pre, ATTR_LABEL);

  /* A blank explicit label is the table-unnamed rule applied to a code
     block: the author reached for the naming attribute and left it empty,
     and the fallbacks below would never run — the served name would be an
     empty span, and the scroll region's aria-labelledby a pointer at
     nothing. There is a name here or this does not build. */
  if (explicit !== undefined && explicit.trim() === "") {
    refuse(file, pre, "blocks:prose:pre-unnamed", [
      `This code block carries ${ATTR_LABEL} with nothing in it.`,
      "The wrapper makes the block a focusable scroll region, and the region is named by reference to that text — so a blank one is a tab stop that announces nothing, which is worse than the unnamed block it replaced.",
      `Write the name (${ATTR_LABEL}="Rust code"), or drop the attribute entirely and let the fence's language name it.`,
    ]);
  }

  const servedName =
    incomingLabelledBy !== undefined && incomingLabelledBy.trim() !== ""
      ? undefined
      : (explicit ??
        (incomingLabel !== undefined && incomingLabel.trim() !== "" ? incomingLabel : undefined) ??
        codeName(languageOf(pre), config.strings, config.languages));

  const labelledBy = servedName === undefined ? (incomingLabelledBy?.trim() ?? undefined) : nameId;

  /* An incoming description is KEPT and ours appended: aria-describedby takes
     a list, and dropping a pipeline's description to make room for an
     operating hint trades information for information. The runtime subtracts
     only the id of the element marked data-blocks-scroll-hint, so the
     pipeline's description survives demotion. */
  const incomingDescribedBy = getString(pre, "aria-describedby");
  const describedBy = [incomingDescribedBy, hintId].filter(Boolean).join(" ");

  removeProperty(pre, ATTR_LABEL);
  removeProperty(pre, "aria-label");
  addClass(pre, "blocks-prose-pre__code");
  setProperty(pre, "data-blocks-part", "prose-pre-code");
  setProperty(pre, "data-blocks-scroller", "");
  setProperty(pre, "role", "group");
  setProperty(pre, "tabIndex", 0);
  if (labelledBy !== undefined) setProperty(pre, "aria-labelledby", labelledBy);
  setProperty(pre, "aria-describedby", describedBy);

  const children: ElementContent[] = [];

  if (servedName !== undefined) {
    children.push(
      element(
        "span",
        {
          id: nameId,
          className: [config.visuallyHiddenClass],
          "data-blocks-part": "prose-pre-name",
        },
        [{ type: "text", value: servedName }],
      ),
    );
  }

  children.push(
    element(
      "span",
      {
        id: hintId,
        className: [config.visuallyHiddenClass],
        "data-blocks-part": "prose-pre-hint",
        "data-blocks-scroll-hint": "",
      },
      [{ type: "text", value: config.strings.scrollHint }],
    ),
    pre,
  );

  const wrapper = element(
    "blocks-prose-pre",
    { className: ["blocks-prose-pre"], "data-blocks-part": "prose-pre" },
    children,
  );
  wrapper.position = pre.position;
  return wrapper;
}

/* --------------------------------------------------------------------------
   LINKS
   -------------------------------------------------------------------------- */

/** The new-tab glyph. Built as literal hast because it is SVG: property keys
    in the SVG schema are not the HTML ones, and drawing it in `currentColor`
    is what makes it exactly as legible as the link text, in any theme. */
function newTabMark(): Element {
  const path = (d: string): Element => ({
    type: "element",
    tagName: "path",
    properties: { d },
    children: [],
  });

  return {
    type: "element",
    tagName: "svg",
    properties: {
      className: ["blocks-prose-link__mark"],
      "data-blocks-part": "prose-link-mark",
      viewBox: "0 0 24 24",
      width: 24,
      height: 24,
      ariaHidden: "true",
      focusable: "false",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    },
    children: [
      path("M14 4h6v6"),
      path("M20 4 11 13"),
      path("M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"),
    ],
  };
}

function tokenList(node: Element, name: string): string[] {
  const value = node.properties[name];
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string") return value.split(/\s+/).filter(Boolean);
  return [];
}

function annotateLink(anchor: Element, config: Resolved, file: VFile): void {
  const href = getString(anchor, "href");
  if (href === undefined) return;

  /* Never ours to touch: the footnote round trip is another component's
     contract, and an anchor a kit component already built carries its own
     part. */
  if (hasProperty(anchor, "data-footnote-ref")) return;
  if (hasProperty(anchor, "data-footnote-backref")) return;
  if (getString(anchor, "data-blocks-part") === "prose-link") return;

  const authorTarget = getString(anchor, "target");
  const external = isExternalHref(href, config.site);
  const web = isWebHref(href, config.site);

  /*
    Two questions, not one. "Does it leave the site" decides whether a new tab
    is even on the table; "is it a web page" decides whether a new tab is what
    would happen. `mailto:` and `tel:` are external by every measure and open
    no tab at all — they hand off to another application — so promising one
    would be a false statement in the accessible name.
  */
  const opensNewTab = (external && web && config.newTab) || authorTarget === "_blank";
  const showMark = config.mark ?? opensNewTab;

  if (showMark && !opensNewTab) {
    refuse(file, anchor, "blocks:prose:mark-without-new-tab", [
      `mark was turned on, but this link (href: ${href}) does not open a new tab, so the glyph would promise a behaviour the link does not have.`,
      "The mark is the visible half of the new-tab warning (WCAG G201) and means nothing else.",
      "Turn newTab on if these links should open new tabs, or leave mark unset — it defaults to on for exactly the links that do.",
    ]);
  }

  addClass(anchor, "blocks-prose-link");
  setProperty(anchor, "data-blocks-part", "prose-link");

  if (opensNewTab) {
    setProperty(anchor, "target", "_blank");

    /* With no author value, a new-tab link gets `noreferrer` — the kit's
       privacy default, which implies `noopener` too. With an author value,
       the author is authoritative about referrers and only the security
       floor is topped up. */
    const existing = tokenList(anchor, "rel");
    const tokens = new Set(existing);
    tokens.add(existing.length > 0 ? "noopener" : "noreferrer");
    setProperty(anchor, "rel", [...tokens]);

    anchor.children.push(
      element(
        "span",
        {
          className: [config.visuallyHiddenClass],
          "data-blocks-part": "prose-link-new-tab",
        },
        [{ type: "text", value: config.strings.newTab }],
      ),
    );
  }

  if (showMark) anchor.children.push(newTabMark());
}

/* --------------------------------------------------------------------------
   THE PLUGIN
   -------------------------------------------------------------------------- */

/**
 * The prose hardening, at pipeline level.
 *
 * Idempotent: a `<pre>` already inside a `<blocks-prose-pre>`, a `<table>`
 * already inside a `.blocks-prose-table__scroll`, and an anchor already
 * carrying `data-blocks-part="prose-link"` are all skipped, so running the
 * plugin twice (or running it after a component already rendered the markup)
 * changes nothing.
 */
export const rehypeProse: Plugin<[RehypeProseOptions?], Root> = (options = {}) => {
  const doTables = options.tables ?? true;
  const doCode = options.code ?? true;
  const doLinks = options.links ?? true;

  const strings = mergeStrings(defaultProseStrings, options.strings);

  assertProseText(
    "scrollHint",
    strings.scrollHint,
    "It is the scroll region's aria-describedby target, so a blank one leaves every wrapped table and code block pointing at an empty element — a promise of an explanation that never comes.",
  );
  assertProseText(
    "codeName",
    strings.codeName,
    "It is the template a code block's accessible name is built from, and the region borrows that name for its own, so a blank one ships a focusable group announcing nothing.",
  );
  assertProseText(
    "code",
    strings.code,
    "It is the accessible name of a code block with no language, and the region borrows it, so a blank one ships a focusable group announcing nothing.",
  );
  assertProseText(
    "newTab",
    strings.newTab,
    "It is the announced half of the new-tab warning (WCAG G201) and joins the link's accessible name, so a blank one leaves a sighted reader with the glyph and a screen-reader user with no warning at all.",
  );
  assertSiteUrl(options.site);

  return (tree: Root, file: VFile): void => {
    const config: Resolved = {
      strings,
      languages:
        options.languages === undefined
          ? defaultLanguageNames
          : { ...defaultLanguageNames, ...options.languages },
      visuallyHiddenClass: options.visuallyHiddenClass ?? "blocks-visually-hidden",
      /* Per transform, not per module: two files must never influence each
         other's ids. */
      nextId: idSequence(options.idPrefix ?? "blocks-prose"),
      newTab: options.newTab ?? false,
      mark: options.mark,
      site: options.site,
      onUnnamedTable: options.onUnnamedTable ?? "error",
    };

    visit(
      tree,
      "element",
      (node: Element, index: number | undefined, parent: Parents | undefined) => {
        /*
          Already ours: a second run of this plugin, a component that rendered
          the same markup, or hand-written kit HTML. The wrapper is what makes
          the check reliable — the served markup is the marker.
        */
        const inWrapper =
          isElement(parent) &&
          (parent.tagName === "blocks-prose-table" ||
            parent.tagName === "blocks-prose-pre" ||
            hasClass(parent, "blocks-prose-table__scroll"));

        if (parent === undefined || index === undefined) return undefined;

        /*
          The node is replaced IN PLACE and the traversal is not stopped: the
          walker holds the original node and goes on to its children, which is
          exactly right — the table it just wrapped still contains links this
          pass has to annotate. Returning SKIP here is the version of this
          function that silently leaves every link inside every table
          unannotated.
        */
        if (doTables && node.tagName === "table" && !inWrapper) {
          const wrapper = wrapTable(node, config, file);
          if (wrapper !== null) parent.children[index] = wrapper;
          return undefined;
        }

        if (doCode && node.tagName === "pre" && !inWrapper) {
          parent.children[index] = wrapPre(node, config, file);
          return undefined;
        }

        if (doLinks && node.tagName === "a") annotateLink(node, config, file);

        return undefined;
      },
    );
  };
};

/** The `data-*` attributes an authoring layer can use to name a table or a
    code block, exported so @blocks-md/remark writes the same names. */
export const proseAttributes = {
  caption: ATTR_CAPTION,
  label: ATTR_LABEL,
} as const;

export type { ProseLinkSite };
