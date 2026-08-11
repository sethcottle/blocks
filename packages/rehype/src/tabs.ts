/*
  blocks — rehypeTabs: runs of code fences, and directive-marked headed
  sections, turned into the tabs component's served markup.

  WHAT IT EMITS IS A RUN OF HEADED SECTIONS, NOT A TABLIST, and that is the
  whole point (DECISIONS.md entry 8, conventions §1): the served document for
  a three-way tab set is three <section class="blocks-tabs__panel"> elements,
  each opening with a real heading, all visible, in source order, with no
  `hidden` attribute on anything. The picker is built at runtime by
  @blocks-md/core/behaviors/tabs, from those headings. A build-time tablist
  would be the one thing this component's architecture exists to make
  impossible: a tab wired to a panel it does not own, and content deleted for
  every reader whose bundle did not arrive.

  So this plugin's entire job is to produce markup that is CORRECT WITHOUT
  JAVASCRIPT and that the runtime can read: the custom element, the set's
  name, the panel class, the heading class. Everything else is the runtime's.

  WHY GROUPING IS CONSERVATIVE. An adjacent run of fences becomes a tab set
  only when every fence in it has a language AND those languages are all
  different. Two `ts` fences in a row are far more likely to be a
  wrong-way/right-way pair than a picker with two identically named tabs — and
  a tab set whose tabs cannot be told apart is a defect this plugin would have
  introduced. Where the rule declines, nothing is written and a message says
  why: leaving the markup alone leaves a complete, readable document (the
  behavior's own bail-out reasoning, applied one layer up), so declining is
  safe in a way that guessing is not.

  THE DIRECTIVE PATH takes a marked container — `:::tabs{label="Platform"}`
  through remark-directive, or any element carrying `data-blocks-tabs` — and
  splits it at its first heading level. That is where a set with prose panels
  comes from; the fence rule is the ergonomic shortcut for the common case.
*/

import type { Element, ElementContent, Root, RootContent } from "hast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { mergeStrings, note, refuse } from "./util/guard.ts";
import {
  addClass,
  classNames,
  element,
  getString,
  hasClass,
  hasProperty,
  isElement,
  isWhitespace,
  removeProperty,
  setProperty,
  textOf,
} from "./util/hast.ts";
import { defaultLanguageNames, displayLanguage } from "./util/languages.ts";

export interface RehypeTabsStrings {
  /**
   * The name of a tab set built from a run of code fences — the QUESTION the
   * tabs are answers to, which for a run of languages is the word
   * "Language". It becomes the tablist's accessible name at runtime, so an
   * empty one would leave the group announcing as unnamed.
   */
  codeGroupLabel: string;
}

export const defaultTabsStrings: RehypeTabsStrings = {
  codeGroupLabel: "Language",
};

export interface RehypeTabsOptions {
  /** Overrides for the English defaults (conventions §6). */
  strings?: Partial<RehypeTabsStrings>;
  /** Group adjacent code fences. On by default. */
  codeFences?: boolean;
  /**
   * Heading level for the headings generated over grouped code fences.
   * Default 3, one step below the `##` sections long-form markdown is
   * usually written in — the served outline is the whole of the no-script
   * experience, so match the section the set sits in.
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Extra or replacement language display names, merged over the kit's map. */
  languages?: Record<string, string>;
  /**
   * The container an authoring layer marks a set of headed sections with.
   * Recognised either by tag name (remark-directive's generic mapping turns
   * `:::tabs` into a `<tabs>` element) or by attribute.
   */
  container?: {
    /** Default `"tabs"`. */
    tagName?: string;
    /** Default `"data-blocks-tabs"`. */
    property?: string;
    /** Where the set's name is read from. Default `["label", "data-label"]`. */
    labelProperties?: string[];
  };
  /**
   * What to do when an adjacent run of fences cannot become a tab set —
   * a fence with no language, or two fences that would produce the same tab
   * name. `"warn"` (default) reports and leaves the markup alone; `"ignore"`
   * is silent; `"error"` refuses the build, for a project that wants every
   * run to be a set or none.
   */
  onAmbiguousGroup?: "warn" | "ignore" | "error";
}

const PANEL_CLASS = "blocks-tabs__panel";
const HEADING_CLASS = "blocks-tabs__heading";
const TAG = "blocks-tabs";

/** A code block, whichever layer has already touched it: a bare `<pre>`, or
    the `<blocks-prose-pre>` wrapper rehypeProse puts around one. */
function codeBlockOf(node: RootContent | ElementContent): Element | null {
  if (!isElement(node)) return null;
  if (node.tagName === "pre") return node;
  if (node.tagName === "blocks-prose-pre") {
    for (const child of node.children) {
      if (isElement(child, "pre")) return node;
    }
  }
  return null;
}

/** The `<pre>` inside a code block node (itself, or the wrapped one). */
function preOf(block: Element): Element | null {
  if (block.tagName === "pre") return block;
  for (const child of block.children) if (isElement(child, "pre")) return child;
  return null;
}

/**
 * The language id of a code fence, from either place a pipeline records it:
 * `data-language` on the `<pre>` (Shiki, Astro) or a `language-*` /`lang-*`
 * class on the `<code>` (mdast-util-to-hast's own output).
 */
export function codeLanguageOf(block: Element): string | undefined {
  const pre = preOf(block);
  if (pre === null) return undefined;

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

/** Whether one element is somewhere inside another. In its own function so
    the answer arrives as a return value (a `let` written from inside a
    visitor reads back as its initialiser under TypeScript's flow analysis). */
function contains(ancestor: Element, node: Element): boolean {
  let found = false;
  visit(ancestor, "element", (candidate: Element) => {
    if (candidate === node) found = true;
  });
  return found;
}

function heading(level: number, text: string): Element {
  return element(`h${level}`, { className: [HEADING_CLASS], "data-blocks-part": "tabs-heading" }, [
    { type: "text", value: text },
  ]);
}

function panel(children: ElementContent[]): Element {
  return element(
    "section",
    { className: [PANEL_CLASS], "data-blocks-part": "tabs-panel" },
    children,
  );
}

function tabSet(label: string, panels: Element[]): Element {
  return element(TAG, { "data-blocks-part": "tabs", label }, panels);
}

/**
 * Adjacent code fences and directive-marked headed sections → `<blocks-tabs>`
 * served markup.
 *
 * Idempotent: a `<blocks-tabs>` is never entered by the fence pass (its
 * children are already panels), and a marked container that has already been
 * converted no longer exists to convert.
 */
export const rehypeTabs: Plugin<[RehypeTabsOptions?], Root> = (options = {}) => {
  const strings = mergeStrings(defaultTabsStrings, options.strings);
  const groupFences = options.codeFences ?? true;
  const level = options.headingLevel ?? 3;
  const languages =
    options.languages === undefined
      ? defaultLanguageNames
      : { ...defaultLanguageNames, ...options.languages };
  const containerTag = options.container?.tagName ?? "tabs";
  const containerProperty = options.container?.property ?? "data-blocks-tabs";
  const labelProperties = options.container?.labelProperties ?? ["label", "data-label"];
  const onAmbiguous = options.onAmbiguousGroup ?? "warn";

  if (!Number.isInteger(level) || level < 2 || level > 6) {
    throw new TypeError(
      `[@blocks-md/rehype] rehypeTabs: headingLevel must be a whole number from 2 to 6, not ${String(level)}. It is the level of the heading each panel opens with when the tab strip is not there.`,
    );
  }

  if (strings.codeGroupLabel.trim() === "") {
    throw new TypeError(
      "[@blocks-md/rehype] rehypeTabs: strings.codeGroupLabel cannot be blank. It becomes the tab list's accessible name, and the runtime refuses to build a picker for an unnamed set — so a blank one ships the code blocks with no picker at all. Translate it rather than emptying it.",
    );
  }

  return (tree: Root, file: VFile): void => {
    /* ---------------------------------------------------------- directives */

    const containers: Element[] = [];
    visit(tree, "element", (node: Element) => {
      if (node.tagName === TAG) return "skip";
      if (node.tagName === containerTag || hasProperty(node, containerProperty)) {
        containers.push(node);
      }
      return undefined;
    });

    for (const container of containers) {
      /* A tab set inside a tab set is two rows of tabs and two roving tab
         orders on one screen, with nothing telling a reader which row the
         arrow keys belong to. The Astro guard refuses it in source; this
         refuses it in the tree. */
      for (const child of containers) {
        if (child === container) continue;
        if (contains(container, child)) {
          refuse(file, child, "blocks:tabs:nested", [
            "A tab set is nested inside another tab set.",
            "Two rows of tabs means two roving tab orders on one screen, and nothing tells a reader which row the arrow keys are moving in.",
            "Put the inner set after the outer one, or use a disclosure for the second level.",
          ]);
        }
      }

      const label = labelProperties
        .map((name) => getString(container, name))
        .find((value) => value !== undefined && value.trim() !== "");

      if (label === undefined) {
        refuse(file, container, "blocks:tabs:unlabelled", [
          "This tab set has no label.",
          'The label names the whole set, which is the question the tabs are answers to: label="Platform" rather than the reader having to infer it from "iOS" and "Android".',
          "It becomes the tab list's accessible name, and without it the group announces as unnamed — so the runtime refuses to build a picker at all.",
          `Write it as an attribute on the container, e.g. :::tabs{label="Platform"} or ${containerProperty} with a label="…".`,
        ]);
      }

      const sections: Element[] = [];
      let splitLevel: number | null = null;
      let current: Element | null = null;

      for (const child of container.children) {
        if (isWhitespace(child)) {
          if (current !== null) current.children.push(child);
          continue;
        }

        const asHeading = isElement(child) && /^h[1-6]$/.test(child.tagName) ? child : undefined;
        const headingLevel = asHeading === undefined ? null : Number(asHeading.tagName.slice(1));

        if (
          asHeading !== undefined &&
          headingLevel !== null &&
          (splitLevel === null || headingLevel === splitLevel)
        ) {
          splitLevel ??= headingLevel;

          const name = textOf(asHeading).trim();
          if (name === "") {
            refuse(file, asHeading, "blocks:tabs:unnamed-panel", [
              "A tab set panel opens with an empty heading.",
              "The heading IS the tab's name: the runtime reads its text to build the button and then hides it, because at that point the button is the same word.",
              "An empty one means no name to build a tab from, so the set stays a plain run of sections and one of them has nothing saying what it is.",
            ]);
          }

          addClass(asHeading, HEADING_CLASS);
          setProperty(asHeading, "data-blocks-part", "tabs-heading");

          current = panel([asHeading]);
          sections.push(current);
          continue;
        }

        if (current === null) {
          refuse(file, child, "blocks:tabs:content-before-first-panel", [
            "There is content inside this tab set before its first heading, and it belongs to no panel.",
            "Every panel starts at a heading, so anything above the first one would be shown whichever tab is selected — which is not a thing a tab set can express.",
            "Move it above the tab set.",
          ]);
        }

        current.children.push(child);
      }

      if (sections.length < 2) {
        refuse(file, container, "blocks:tabs:one-panel", [
          `This tab set has ${sections.length === 0 ? "no panels" : "a single panel"}.`,
          "One tab is not a choice: the picker would be a single button that cannot be moved off, and with the script blocked it is a heading with a border around it.",
          "Give it at least two headed sections, or use a disclosure if the point is to fold one block of content away.",
        ]);
      }

      /*
        The container is CONVERTED, not replaced, and the difference is every
        attribute the author put on it. Assigning a fresh property bag over
        the top discarded an `id` that may already be a fragment target
        somebody has shared (core's tabs behavior takes the opposite position
        for panel ids in as many words: "renaming its target would break it
        silently"), the `class` the Astro skin has a prop for, and `dir` on a
        set whose panels are in another script.

        So: consume this plugin's own authoring attributes — the marker and
        every property a label could have been read from — and serve
        everything else. With `class` the only author attribute, the result
        is byte-identical to what <Tabs class="…" label="…"> renders.
      */
      container.tagName = TAG;
      removeProperty(container, containerProperty);
      for (const name of labelProperties) removeProperty(container, name);
      setProperty(container, "data-blocks-part", "tabs");
      setProperty(container, "label", label.trim());
      container.children = sections;
    }

    /* -------------------------------------------------------- code fences */

    if (!groupFences) return;

    const groupIn = (parent: Root | Element): void => {
      /* Never inside a tab set: its children are panels already, and a panel
         holding one fence is not a run of two. */
      if (isElement(parent) && (parent.tagName === TAG || hasClass(parent, PANEL_CLASS))) {
        return;
      }

      const children = parent.children as ElementContent[];
      const out: ElementContent[] = [];
      let index = 0;

      while (index < children.length) {
        const child = children[index];
        if (child === undefined) break;

        const block = codeBlockOf(child);
        if (block === null) {
          if (isElement(child)) groupIn(child);
          out.push(child);
          index += 1;
          continue;
        }

        /* The maximal run of code blocks separated by nothing but
           whitespace. Anything else — a paragraph, a comment, a heading —
           ends it, because the author put something between them. */
        const run: Element[] = [];
        let scan = index;
        let last = index;

        while (scan < children.length) {
          const node = children[scan];
          if (node === undefined) break;
          if (isWhitespace(node)) {
            scan += 1;
            continue;
          }
          const next = codeBlockOf(node);
          if (next === null) break;
          run.push(next);
          last = scan;
          scan += 1;
        }

        if (run.length < 2) {
          out.push(child);
          index += 1;
          continue;
        }

        const names = run.map((node) => displayLanguage(codeLanguageOf(node), languages));
        const unnamed = names.some((name) => name === undefined);
        const duplicated = new Set(names).size !== names.length;

        if (unnamed || duplicated) {
          if (onAmbiguous !== "ignore") {
            const lines = unnamed
              ? [
                  `${run.length} code blocks sit next to each other and at least one has no language, so it cannot be given a tab name.`,
                  "They have been left as they were — a run of code blocks, which is a complete and readable document.",
                  "Mark every fence with its language to make this a tab set, or separate them with prose if they were never meant to be one.",
                ]
              : [
                  `${run.length} code blocks sit next to each other and two of them would produce the same tab name (${names.filter(Boolean).join(", ")}).`,
                  "Two tabs a reader cannot tell apart is worse than two code blocks, so they have been left as they were.",
                  "Give them distinct languages, or write the set explicitly with a :::tabs container and your own headings.",
                ];
            if (onAmbiguous === "error") {
              refuse(file, run[0], "blocks:tabs:ambiguous-group", lines);
            }
            note(file, run[0], "blocks:tabs:ambiguous-group", lines);
          }

          /* The WHOLE run is passed through, not just its first block. A
             three-fence run whose first two collide must not quietly become
             a two-tab set out of its tail — the author wrote three code
             blocks, and what they get back is three code blocks. */
          for (let position = index; position <= last; position += 1) {
            const passthrough = children[position];
            if (passthrough !== undefined) out.push(passthrough);
          }
          index = last + 1;
          continue;
        }

        const panels = run.map((node, position) =>
          panel([heading(level, names[position] ?? ""), node]),
        );

        const built = tabSet(strings.codeGroupLabel, panels);
        built.position = run[0]?.position;
        out.push(built);
        index = last + 1;
      }

      parent.children = out as typeof parent.children;
    };

    groupIn(tree);
  };
};
