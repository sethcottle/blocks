/*
  `:::pull-quote{who="P4" role="Research participant"}` → someone else's
  words, set apart.

  TWO SHAPES, AND THE DIFFERENCE IS SEMANTIC RATHER THAN VISUAL: with an
  attribution it is a `<figure>` wrapping a `<blockquote>` and a
  `<figcaption>`; without one it is a bare `<blockquote>`. A `<figure>` whose
  `<figcaption>` would be empty is a container announced as a figure with
  nothing in it to describe, so the wrapper appears only when there is
  something to put in it.

  `<cite>` goes on the WORK and never on the person. The HTML specification
  says so outright — a person's name is not the title of a work — and nearly
  every blockquote example on the web does it anyway, which costs the one
  element that could tell assistive technology "this is the study, the talk,
  the report it came from" any meaning at all. So `who` is a `<span>` and
  `source` is a `<cite>`, and a quote with no named work simply has no
  `<cite>`, which is the honest state of it.

  The commas are real text nodes, never generated content: `::before` text is
  announced by some screen readers and silently dropped by others, so an
  attribution built out of it is one a reader hears differently depending on
  their software.

  Why a directive at all, when markdown already has `>`: a blockquote can
  carry the words and cannot carry who said them. The attribution is the
  part plain markdown has no syntax for, which is exactly the line this
  package draws between a directive and a rehype upgrade.
*/

import type { Properties } from "hast";
import type { RootContent } from "mdast";
import type { VFile } from "vfile";

import { type BlocksElement, classList, element, text } from "../element.ts";
import { blocksError } from "../message.ts";
import {
  type Attributes,
  assertKnownAttributes,
  attributesOf,
  optionalText,
  safeUrl,
} from "./attributes.ts";
import { refuseBracketLabel } from "./callout.ts";
import type { BlocksDirective } from "./nodes.ts";

export const PULL_QUOTE_ATTRIBUTES = ["who", "role", "source", "sourceUrl"] as const;

const RENAMED: Record<string, string> = {
  author: "who",
  name: "who",
  cite: "source",
  citation: "source",
  work: "source",
  url: "sourceUrl",
  href: "sourceUrl",
  link: "sourceUrl",
};

export function readPullQuote(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes = attributesOf(node),
): {
  who: string | undefined;
  role: string | undefined;
  source: string | undefined;
  sourceUrl: string | undefined;
  className: string | undefined;
  id: string | undefined;
} {
  assertKnownAttributes(file, node, attributes, PULL_QUOTE_ATTRIBUTES, RENAMED);

  const who = optionalText(file, node, attributes, "who", [
    "It is who said it — a person, a role, or a team.",
  ]);
  const role = optionalText(file, node, attributes, "role", [
    "It is the context that makes the name worth reading.",
  ]);
  const source = optionalText(file, node, attributes, "source", [
    "It is the named work the quotation came from: an interview round, a report, a recorded session.",
  ]);
  const sourceUrl = optionalText(file, node, attributes, "sourceUrl", [
    "It is where the named work can be read.",
  ]);

  if (role && !who) {
    blocksError(file, node, [
      "`role` was given with no `who`.",
      "A role with nobody attached to it is not an attribution: it reads as one while naming no one.",
      "Add `who`, or move the text into `source` if it names a work rather than a person.",
    ]);
  }

  if (sourceUrl && !source) {
    blocksError(file, node, [
      "`sourceUrl` was given with no `source`.",
      "A bare URL is not a citation: there is nothing to put the link on, and `blockquote[cite]` would point at a work the reader is never told the name of.",
      "Name the work in `source`.",
    ]);
  }

  return {
    who,
    role,
    source,
    sourceUrl: sourceUrl === undefined ? undefined : safeUrl(file, node, "sourceUrl", sourceUrl),
    className: attributes.class,
    id: attributes.id,
  };
}

/** The served markup, byte-for-byte what `<PullQuote>` renders. */
export function compilePullQuote(file: VFile, node: BlocksDirective): RootContent {
  if (node.type !== "containerDirective") {
    blocksError(file, node, [
      "`pull-quote` is a block directive: it wraps the quotation, so it needs three colons and a closing fence.",
      'Write `:::pull-quote{who="…"}`, the quoted words, then `:::` on its own line.',
    ]);
  }

  const { who, role, source, sourceUrl, className, id } = readPullQuote(file, node);
  /* `who`, not `label`: a bracketed `:::pull-quote[P4]` is reaching for the
     attribution, and this component has no `label` for the message to send
     an author to. */
  const body = refuseBracketLabel(file, node, "who");

  if (body.length === 0) {
    blocksError(file, node, [
      "This pull quote has no quotation in it.",
      "Put the quoted words between the opening `:::pull-quote{…}` line and the closing `:::`.",
    ]);
  }

  /* The directive writes the <blockquote> itself, so `>` markers inside it
     would nest a quotation inside a quotation — announced as two levels of
     quoting, and indented twice. Refused rather than unwrapped, because
     silently deleting somebody's markers is the same quiet copy-edit the
     outcome block refuses. */
  const quoted = body.find((child) => child.type === "blockquote");
  if (quoted) {
    blocksError(file, quoted, [
      "This quotation is already inside a `:::pull-quote`, which writes the `<blockquote>` itself.",
      "Nested blockquotes are announced as two levels of quoting and indented twice.",
      "Drop the `>` markers and leave the words as ordinary paragraphs.",
    ]);
  }

  const attributed = Boolean(who || source);

  const rootProperties: Properties = {
    className: classList(["blocks-pull-quote"], className),
    dataBlocksPart: "pull-quote",
  };
  if (id !== undefined) rootProperties.id = id;

  if (!attributed) {
    /* No attribution, so no wrapper and no caption: the quotation on its own
       is the whole component, and the root IS the quote. `cite` cannot
       appear here — `sourceUrl` requires `source`, and `source` makes the
       quote attributed. */
    return element("blockquote", rootProperties, body);
  }

  const quoteProperties: Properties = {
    className: ["blocks-pull-quote__quote"],
    dataBlocksPart: "pull-quote-quote",
  };
  if (sourceUrl !== undefined) quoteProperties.cite = sourceUrl;

  /* One <figcaption>, read as one phrase: the parts are spans rather than
     separate blocks so the name, the role, and the work arrive as a single
     attribution rather than three fragments a reader has to reassemble. */
  const attribution: RootContent[] = [];

  if (who !== undefined) {
    attribution.push(
      element("span", { className: ["blocks-pull-quote__who"], dataBlocksPart: "pull-quote-who" }, [
        text(who),
      ]),
    );
  }

  if (who !== undefined && role !== undefined) {
    attribution.push(
      element(
        "span",
        { className: ["blocks-pull-quote__role"], dataBlocksPart: "pull-quote-role" },
        [text(`, ${role}`)],
      ),
    );
  }

  if (who !== undefined && source !== undefined) attribution.push(text(", "));

  if (source !== undefined) {
    const inner: RootContent[] =
      sourceUrl === undefined
        ? [text(source)]
        : [
            element(
              "a",
              {
                className: ["blocks-pull-quote__link"],
                dataBlocksPart: "pull-quote-link",
                href: sourceUrl,
              },
              [text(source)],
            ),
          ];

    attribution.push(
      element(
        "cite",
        { className: ["blocks-pull-quote__source"], dataBlocksPart: "pull-quote-source" },
        inner,
      ),
    );
  }

  const figure: BlocksElement = element("figure", rootProperties, [
    element("blockquote", quoteProperties, body),
    element(
      "figcaption",
      {
        className: ["blocks-pull-quote__attribution"],
        dataBlocksPart: "pull-quote-attribution",
      },
      attribution,
    ),
  ]);

  return figure;
}
