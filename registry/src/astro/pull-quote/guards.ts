/*
  The rules a pull quote has to satisfy, in one place, self-contained
  (conventions §8): accessibility invariants are build errors with corrective
  messages, not lint warnings. Ported from the source site's
  editorial-guards.ts, where the reasoning was earned the hard way — there
  are two authoring paths, and a rule enforced on only one of them is not a
  rule.

  Component-rendered pull quotes get assertPullQuote() on their own props, so
  a bad prop fails at the file that set it. Hand-written markup — markdown
  pipelines where no component layer exists — gets assertPullQuoteMarkup(),
  which reads the raw source string and refuses a quotation that is not built
  on a real <blockquote>. Component-capable pipelines (`.mdx`) run the same
  function with format "mdx", where hand-written markup is refused outright:
  MDX passes literal HTML straight through, so nothing would run the
  attribution rules on it — the component is the only path those guarantees
  can reach.

  WHAT IS GUARANTEED, and why each one is a build error rather than a review
  comment:

    A QUOTATION IS A <blockquote>. A styled <div> with a rule down its left
    edge is a quotation only to a reader who can see it. Nothing else in the
    accessibility tree says "these are somebody else's words".

    AN ATTRIBUTION HAS SOMEBODY IN IT. `role` without `who` is a job title
    floating free — "Airport operations lead" attributed to nobody — which
    reads as an attribution while naming no one. Move it to `source` if it
    names a work rather than a person.

    A CITATION LINK HAS SOMETHING TO SIT ON. `sourceUrl` without `source` is
    a bare URL: there is no work named for the link to attach to, and the
    machine-readable half (blockquote[cite]) would point at a document the
    reader is never told the name of.

    A <figure> HAS SOMETHING TO CAPTION. Enforced structurally rather than by
    assertion — the component renders the wrapper only when there is an
    attribution to put in it — and checked here on the hand-written path,
    where an author can write the wrapper and forget the caption.

    AN ATTRIBUTION HAS A <figure> TO CAPTION IT, and that half is checked
    whether or not the body contains a figure-form pull quote at all. The
    mistake it catches is the trimmed copy block: an author copies the
    attributed block, deletes the <figure> wrapper, and is left with a
    <figcaption> loose in the flow beside a bare <blockquote> — where the
    accessibility tree draws no relationship at all between the words and the
    name. Gating that tally on the presence of a <figure> would have made the
    check blind to precisely the body that produces it.

  WHAT THIS DELIBERATELY DOES NOT DO is parse HTML. The markup checks below
  are counts and per-tag attribute reads over a source string. The cost is
  stated plainly: the counting half can tell you a body has three figure-form
  pull quotes and only two attributions, and it cannot tell you which of the
  three is bare. The message says so and names the file, which is enough to
  find it in a file the person reading the error is already editing. (For the
  same reason, class attributes are matched double-quoted — the shape every
  documented copy block uses — so a hand-rolled single-quoted attribute is
  simply not counted rather than miscounted.)

  Membership is exact token equality against the split class list, never a
  substring or word-boundary match: `\bblocks-pull-quote\b` happily matches
  on into a consumer's `blocks-pull-quote-note`, which would make the count
  and the root-element check disagree about what they were checking
  (the lesson recorded in the outcome guards).
*/

/** Frames a build failure so it names the component and the offending block. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block: Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. This reads
     the same in a terminal and in the browser overlay. */
  throw new Error([`<PullQuote> (${subject}):`, ...lines].join(" "));
}

/**
 * Text that has to say something.
 *
 * Optional props already allow an omission, so this is aimed at the shape an
 * omission cannot reach: a prop wired to a value that turned out to be an
 * empty string, which type-checks and renders an empty element — an
 * attribution with a blank name in it is worse than no attribution, because
 * the <figure> wrapper appears and announces a caption that says nothing.
 */
function assertText(subject: string, field: string, value: unknown): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(subject, [
      `${field} was passed but is empty.`,
      "An empty attribution part renders a caption with nothing in it — a figure announced to a screen reader as having something to describe, describing nothing.",
      `Give ${field} a value, or omit the prop entirely.`,
    ]);
  }
}

/**
 * The attribution's invariants.
 *
 * Both refusals are about the same thing: an attribution that names nobody
 * and nothing is furniture wearing the costume of a citation.
 */
export function assertPullQuote(
  who: string | undefined,
  role: string | undefined,
  source: string | undefined,
  sourceUrl: string | undefined,
): void {
  /* What to call this block in the error. `??` alone is not enough: the
     blank-string case is exactly the one being reported, and `<PullQuote>
     ():` names nothing. First non-blank part, or the honest fallback. */
  const named = [who, source].find((part) => typeof part === "string" && part.trim() !== "");
  const subject = named ?? "unattributed";

  if (who !== undefined) assertText(subject, "who", who);
  if (role !== undefined) assertText(subject, "role", role);
  if (source !== undefined) assertText(subject, "source", source);
  if (sourceUrl !== undefined) assertText(subject, "sourceUrl", sourceUrl);

  if (role && !who) {
    fail(subject, [
      "role was given with no `who`.",
      "A role with nobody attached to it is not an attribution: it reads as one while naming no one.",
      "Add `who`, or move the text into `source` if it names a work rather than a person.",
    ]);
  }

  if (sourceUrl && !source) {
    fail(subject, [
      "sourceUrl was given with no `source`.",
      "A bare URL is not a citation and there would be nothing to put the link on, while blockquote[cite] would point at a work the reader is never told the name of.",
      "Name the work in `source`.",
    ]);
  }
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the pull-quote HTML because no
   component is available to them. Call assertPullQuoteMarkup(entry.body,
   file) from the page template or content loader; it throws with a
   corrective message on the first violation and is a no-op on a body with no
   pull quotes, so it is safe to run over everything.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented pull-quote snippet — this
 * very markup, quoted in a post about the kit — does not trip the rules on
 * its own examples.
 *
 * Line by line rather than one regex, because a regex for nested and
 * unbalanced fences is unreadable and this is the kind of thing that has to
 * be obviously correct. Content is replaced with blank lines rather than
 * deleted so reported line numbers still point at the real line. Indented
 * code blocks are not stripped: catching them properly means tracking
 * whether the previous block was a list item, and pull-quote markup indented
 * four spaces is far more likely to be a real block that got over-indented
 * than a code sample.
 */
function stripCode(body: string): string {
  const lines = body.split("\n");
  let fence: string | null = null;

  const out = lines.map((line) => {
    const opener = /^\s*(`{3,}|~{3,})/.exec(line);

    if (fence !== null) {
      if (opener && line.trim().startsWith(fence)) fence = null;
      return "";
    }

    if (opener) {
      /* The group always exists when the regex matches; index access widens
         to `| undefined` under noUncheckedIndexedAccess, so restate it. */
      fence = opener[1] ?? opener[0];
      return "";
    }

    return line.replace(/`[^`\n]*`/g, "");
  });

  return out.join("\n");
}

/** 1-based line of a match index, for the error message. */
function lineOf(body: string, index: number): number {
  return body.slice(0, index).split("\n").length;
}

/** One tag with a (double-quoted) class attribute, split into what the
    checks below ask about. */
interface ClassedTag {
  /** Character index of the `<`, for line numbers in messages. */
  index: number;
  /** Tag name, lowercased. */
  tag: string;
  /** The class attribute split into its tokens. */
  classes: string[];
}

/**
 * Every tag in the source that carries a class attribute, from one scan.
 *
 * The class attribute must follow whitespace (`\s`), so a `data-class="…"`
 * cannot be misread as a class attribute by matching on its tail. matchAll
 * rather than an exec loop: spec-guaranteed advance past each match and no
 * assignment-in-condition (DECISIONS entry 8).
 */
function classedTags(source: string): ClassedTag[] {
  return Array.from(
    source.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?\sclass\s*=\s*"([^"]*)"/g),
    (hit) => ({
      index: hit.index,
      tag: (hit[1] ?? "").toLowerCase(),
      classes: (hit[2] ?? "").split(/\s+/).filter(Boolean),
    }),
  );
}

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Counted rather than parsed — see the header for what that buys and what it
 * costs. In `md`, three checks:
 *
 * 1. Every pull quote is a `<figure>` (attributed) or a `<blockquote>`
 *    (bare). Any other element is refused: a styled `<div>` is a quotation
 *    only to a reader who can see it.
 * 2. Every figure-form pull quote has a real `<blockquote>` inside it. The
 *    wrapper is not the quotation; the blockquote is.
 * 3. Attributions and figure wrappers come in pairs — a `<figure>` with no
 *    `<figcaption>` is a container announced as having something to
 *    describe with nothing in it, and an attribution outside a `<figure>` is
 *    a caption with no figure to caption. The second half runs even when the
 *    body contains no figure form at all: a lone `<figcaption>` beside a bare
 *    `<blockquote>` is the shape trimming the wrapper leaves behind, and it
 *    is the one this rule exists for.
 *
 * In `mdx`, hand-written pull-quote markup is refused outright, because the
 * checks above are the weaker half of the contract: only the component runs
 * the empty-part, role-without-who, and sourceUrl-without-source refusals,
 * and an MDX file has the component available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty
 *               is a no-op, so this can run over a whole collection.
 * @param file   What to call the file in the error, e.g.
 *               `src/content/posts/${id}.md` — the message must name the
 *               file to open (conventions §8).
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and points at <PullQuote> instead.
 */
export function assertPullQuoteMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = classedTags(source);

  if (format === "mdx") {
    /* Hand-written pull-quote markup in a component file. MDX passes literal
       HTML straight through as JSX, so nothing checks that the attribution
       kept somebody in it or that <cite> landed on the work rather than the
       person — those refusals run in the component's frontmatter, and only
       the component runs them. Any element wearing the block's classes
       counts, root or part: a lone attribution span is not a smaller pull
       quote, it is a fragment. */
    const raw = tags.find((hit) =>
      hit.classes.some(
        (name) => name === "blocks-pull-quote" || name.startsWith("blocks-pull-quote__"),
      ),
    );

    if (raw) {
      throw new Error(
        [
          `A pull quote is written as raw markup in a component file (${file} line ${lineOf(source, raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that the attribution names somebody, or that the wrapper appears only when there is a caption to put in it — those refusals only run inside the component.",
          'Use <PullQuote who="…" source="…">…</PullQuote> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/pull-quote.md.",
        ].join(" "),
      );
    }

    return;
  }

  /* A pull quote is an element whose class list contains the bare block
     name, as an exact token — the one definition every check below shares. */
  const quotes = tags.filter((hit) => hit.classes.includes("blocks-pull-quote"));

  /* Tallied HERE, above every gate below, and the placement is the rule
     rather than tidiness. The likeliest way to produce an orphan attribution
     is to copy the attributed block and delete the <figure> wrapper, which
     leaves a body with a pull quote in it and no figure form anywhere — so a
     tally taken after the `figures.length === 0` return further down would
     never see the one mistake it exists to catch, and the <figcaption> would
     ship loose in the flow, related to the quotation by nothing at all. */
  const attributions = tags.filter((hit) => hit.classes.includes("blocks-pull-quote__attribution"));

  /* Nothing of ours in this body. Neither tally has anything to say, so the
     guard is a no-op and can run over a whole collection. */
  if (quotes.length === 0 && attributions.length === 0) return;

  for (const hit of quotes) {
    if (hit.tag === "figure" || hit.tag === "blockquote") continue;

    throw new Error(
      [
        `class="blocks-pull-quote" sits on a <${hit.tag}> rather than a <figure> or a <blockquote> (${file} line ${lineOf(source, hit.index)}).`,
        "The element is the mechanism: a styled <div> with a rule down its edge is a quotation only to a reader who can see it, and nothing in the accessibility tree says these are somebody else's words.",
        'Use <blockquote class="blocks-pull-quote"> for an unattributed quotation, or <figure class="blocks-pull-quote"> wrapping a <blockquote> and a <figcaption> when there is an attribution.',
        "See docs/components/pull-quote.md for the full copy block.",
      ].join(" "),
    );
  }

  const figures = quotes.filter((hit) => hit.tag === "figure");

  /* More captions than wrappers to put them in — checked before the figure
     gate below, because with no figures at all EVERY attribution is an
     orphan and that is the trimmed-wrapper body this rule was written for.
     It is also the more specific fault of the two the arithmetic can find,
     so it is reported first when a body has both. */
  if (attributions.length > figures.length) {
    const stray = attributions[attributions.length - 1];
    throw new Error(
      [
        `${file} has a pull-quote attribution with no <figure> to caption (line ${stray === undefined ? "?" : lineOf(source, stray.index)}).`,
        "The attribution is a <figcaption>, and a caption outside a figure is neither associated with the quotation nor announced with it — a reader hears the words and then, separately, a name.",
        'Wrap the pair: <figure class="blocks-pull-quote"><blockquote …>…</blockquote><figcaption class="blocks-pull-quote__attribution">…</figcaption></figure>.',
      ].join(" "),
    );
  }

  /* The remaining two checks are about the inside of a <figure>, so they have
     nothing to say about a body that contains none. */
  if (figures.length === 0) return;

  /* Every <blockquote> in the body, classed or not: the one inside a figure
     form carries the __quote class in the copy block, but an author who
     dropped the class still wrote a real quotation, and this check is about
     the element, not the class. */
  const blockquotes = Array.from(source.matchAll(/<blockquote\b/g)).length;
  const bareQuotes = quotes.length - figures.length;

  if (blockquotes < figures.length + bareQuotes) {
    const first = figures[0];
    throw new Error(
      [
        `${file} has ${figures.length} attributed pull quote${figures.length === 1 ? "" : "s"} and not enough <blockquote> elements to go round (first at line ${first === undefined ? "?" : lineOf(source, first.index)}).`,
        "The <figure> is the wrapper; the <blockquote> inside it is the quotation, and without one the block is a caption attached to plain text.",
        "Copy the whole block from docs/components/pull-quote.md rather than trimming an existing one.",
      ].join(" "),
    );
  }

  if (attributions.length < figures.length) {
    const first = figures[0];
    throw new Error(
      [
        `${file} has ${figures.length} pull quote${figures.length === 1 ? "" : "s"} in the <figure> form and only ${attributions.length} attribution${attributions.length === 1 ? "" : "s"} (class="blocks-pull-quote__attribution", first figure at line ${first === undefined ? "?" : lineOf(source, first.index)}).`,
        "A <figure> whose <figcaption> is missing is a container announced to a screen reader as a figure with nothing in it to describe.",
        'Add the <figcaption>, or drop the wrapper and use the bare <blockquote class="blocks-pull-quote"> form.',
      ].join(" "),
    );
  }
}
