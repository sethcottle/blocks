/*
  The rules a tab set has to satisfy, in one place, because there are two
  authoring paths and a rule enforced on only one of them is not a rule.

  Component-rendered content (`.mdx`) gets <Tabs> and <Tab>, so some of the
  guarantees are types plus the assertions each component runs on its own
  props. Components-free content (plain `.md`) hand-writes <blocks-tabs>, so
  the same guarantee has to come from reading the source. This file is both
  halves, and it is deliberately self-contained — no imports — so the copied
  skin owns every line of its own enforcement.

  Accessibility invariants are BUILD ERRORS with corrective messages, not lint
  warnings (conventions §8): a blank label or a one-tab set looks completely
  fine in a diff and on the rendered page, which is exactly why it cannot be
  left to review. Every message names the file to open and prints the fix.

  WHY A COMPONENT CANNOT CHECK THE ONE RULE THAT MATTERS MOST, which is the
  reason this module has more work to do than a per-prop assertion. An Astro
  component cannot inspect its own children: <Tabs> is handed an opaque slot,
  so it cannot count the <Tab> elements inside it, cannot read their labels,
  and cannot tell a set of three from a set of one. That is also precisely why
  the tablist is built at runtime from the panels' headings rather than
  emitted at build time — the markup does not need the count, so the component
  does not need to know it.

  The BUILD still needs to know it, because a one-tab tab set is not a smaller
  tab set, it is a heading in a box with a control that cannot be moved off.
  Nothing on the page would look broken, which is exactly why it has to be a
  build error and not a review comment. So the count is read off the source,
  and both formats go through assertTabsSource below.

  WHAT THIS DELIBERATELY DOES NOT DO is parse HTML or JSX. The checks are
  counts and attribute reads over a source string, plus one region cut so
  "this set has one tab" is answerable rather than only "the page has four
  tabs and three sets". A region runs from one opener to the next, which is
  exact for markup that does not nest, and nesting a tab set inside a tab set
  is refused below.
*/

/* --------------------------------------------------------------------------
   COMPONENT SIDE

   The `.mdx` half. Each component calls the assertion that belongs to it, so
   a bad prop fails at the file that set it rather than at the page.
   -------------------------------------------------------------------------- */

/** Frames a build failure so it names the component and prints the fix. */
function fail(component: string, subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. */
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * A required piece of text that has to say something.
 *
 * Required props already refuse an omission, so this is aimed at the shape a
 * type cannot catch: a prop wired to a value that turned out to be an empty
 * string. For both of the strings this module guards, empty renders a control
 * with no accessible name, which is the exact defect the components exist to
 * prevent and the one that looks completely fine in a diff.
 */
export function assertStructureText(
  component: string,
  prop: string,
  value: unknown,
  why: string,
): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(component, `${prop}=""`, [`${prop} is required and cannot be blank.`, why]);
  }
}

/** The heading level a panel opens with when the tablist is not there. */
export function assertHeadingLevel(label: string, headingLevel: number): void {
  if (!Number.isInteger(headingLevel) || headingLevel < 2 || headingLevel > 6) {
    fail("Tab", `label: ${label}`, [
      `headingLevel={${String(headingLevel)}} is not a heading level. Use a whole number from 2 to 6.`,
      "It is the level of the heading this panel opens with when the tab strip is not there, so it should be one step below the section the tab set sits in.",
    ]);
  }
}

/* --------------------------------------------------------------------------
   SOURCE SIDE

   Both formats, because the count rule applies to both and the raw-markup
   rule applies to whichever format is not supposed to be writing it.
   -------------------------------------------------------------------------- */

/**
 * Blanks out fenced code and inline code spans so a post ABOUT tab sets — one
 * that quotes the markup in a fence — is not refused for the markup it is
 * explaining. Lines are replaced rather than removed so every index the
 * guards report still maps to the real line number.
 *
 * Indented code blocks are not stripped. Catching them properly means
 * tracking whether the previous block was a list item, and a <blocks-tabs>
 * indented four spaces inside a post is far more likely to be a real one that
 * got over-indented than a code sample.
 */
function stripCode(body: string): string {
  const lines = body.split("\n");
  let fence: string | null = null;

  const out = lines.map((line) => {
    const opener = /^\s*(`{3,}|~{3,})/.exec(line);

    if (fence) {
      if (opener && line.trim().startsWith(fence)) fence = null;
      return "";
    }

    if (opener) {
      fence = opener[1] ?? null;
      return "";
    }

    return line.replace(/`[^`\n]*`/g, "");
  });

  return out.join("\n");
}

/** 1-based line number of a character index, for messages that name a line. */
function lineOf(body: string, index: number): number {
  return body.slice(0, index).split("\n").length;
}

/** Counts non-overlapping matches without building the array. */
function countOf(source: string, pattern: RegExp): number {
  return (source.match(new RegExp(pattern.source, "g")) ?? []).length;
}

/**
 * Cuts the source into one slice per set.
 *
 * Each slice runs from an opener to the next opener, or to the end. That is
 * exact for markup that does not nest one set inside another, which is
 * refused separately, and it is what makes "this set has one tab" a question
 * this file can answer at all.
 */
function regions(source: string, opener: RegExp): { index: number; text: string }[] {
  /* matchAll rather than an exec() loop: the spec obliges it to advance past
     a zero-width match, so a regex change cannot become a hung build six
     months later, and there is no assignment-in-condition for the linter to
     object to. */
  const starts = Array.from(
    source.matchAll(new RegExp(opener.source, "g")),
    (hit) => hit.index ?? 0,
  );

  return starts.map((start, position) => ({
    index: start,
    text: source.slice(start, starts[position + 1] ?? source.length),
  }));
}

/**
 * Reads a content body and refuses the mistakes the components cannot see.
 *
 * Call it from the page template (or content-collection loader) that renders
 * the body — reading the source string costs nothing and fails the same build
 * a remark plugin would have, without taking the markdown pipeline as a
 * dependency.
 *
 * Returns whether this body needs the tabs runtime, which is a question only
 * the source can answer and only on the `.md` path. A markdown page cannot
 * render a component, so a <blocks-tabs> there has no way to bring its own
 * script, and the alternative to asking is shipping the runtime to every page
 * whether or not one has a tab set in it: render <TabsRuntime /> when this
 * returns true. On `.mdx` the answer is always false, because <Tabs> pulls
 * the script in itself.
 *
 * @param body   The raw source, e.g. `entry.body`.
 * @param file   How to name the file in an error — a path or collection id
 *               the author can open, e.g. `src/content/posts/tabs-post.md`.
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and checks component usage instead.
 */
export function assertTabsSource(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): boolean {
  if (!body) return false;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${lineOf(source, index)}`;

  /* 0. Nesting, in both formats and in both spellings.

        A tab set inside a tab panel is a real usability failure before it is
        a technical one: two rows of tabs, two roving tab orders, and no way
        for a reader to tell which row the arrow keys belong to. It is also
        the one shape that would make the region scan below wrong, so refusing
        it is what lets every other message in this file be precise. */
  /*
     A depth scan and not a "one opener, then another opener" match, which is
     what this check was first written as and which is wrong:
     `<Tabs> ... </Tabs> ... <Tabs>` matches that shape exactly, so two
     perfectly ordinary sets on one page would have been refused as nested.
     Counting the closers does not rescue it either, because a nested pair and
     a sequential pair both have two of them. Depth is the only thing that
     tells them apart.
  */
  let depth = 0;

  for (const token of source.matchAll(/<(\/?)(blocks-tabs|Tabs)\b/g)) {
    if (token[1] === "/") {
      depth = Math.max(0, depth - 1);
      continue;
    }

    depth += 1;
    if (depth < 2) continue;

    throw new Error(
      [
        `A tab set is nested inside another tab set (${where(token.index ?? 0)}).`,
        "Two rows of tabs means two roving tab orders on one screen, and nothing tells a reader which row the arrow keys are moving in.",
        "Put the inner set after the outer one, or use a disclosure for the second level.",
        "See docs/components/tabs.md.",
      ].join(" "),
    );
  }

  if (format === "mdx") {
    /* 1. Hand-written markup in a component file. MDX passes literal HTML
          through as JSX, so nothing checks that a <blocks-tabs> kept its
          label or its headings. The components cannot be written wrong, so in
          this format they are the only way. */
    const raw = source.search(/<blocks-tabs\b/);
    if (raw >= 0) {
      throw new Error(
        [
          `A tab set is written as raw markup in a component file (${where(raw)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that it kept the parts that make it work without a mouse or without a script.",
          'Use <Tabs label="..."> with <Tab label="..."> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/tabs.md.",
        ].join(" "),
      );
    }

    /* 2. Every <Tab> belongs to a <Tabs>. An orphan renders a headed section
          with a panel's class on it and no picker will ever be built for it,
          so it silently becomes a stray subheading in the middle of an
          article. */
    const outer = countOf(source, /<Tabs\b/);
    const inner = countOf(source, /<Tab\b(?!s)/);

    if (inner > 0 && outer === 0) {
      const hit = /<Tab\b(?!s)/.exec(source);
      throw new Error(
        [
          `<Tab> is used outside a <Tabs> (${where(hit ? hit.index : 0)}).`,
          "On its own it renders a section with a heading and no picker, which reads as a stray subheading rather than as a choice.",
          'Wrap the set in <Tabs label="...">.',
          "See docs/components/tabs.md.",
        ].join(" "),
      );
    }

    /* 3. Every set is a choice. Counted per set rather than per page, which
          is what the region scan buys. */
    for (const region of regions(source, /<Tabs\b/)) {
      const count = countOf(region.text, /<Tab\b(?!s)/);
      if (count >= 2) continue;

      throw new Error(
        [
          `A <Tabs> has ${count === 0 ? "no <Tab> children at all" : "a single <Tab>"} (${where(region.index)}).`,
          count === 0
            ? "It would render an empty box."
            : "One tab is not a choice: the picker would be a single button that cannot be moved off, and with the script blocked it is a heading with a border around it.",
          "Pass at least two, or use a disclosure if the point is to fold one block of content away.",
          "See docs/components/tabs.md.",
        ].join(" "),
      );
    }

    return false;
  }

  /* 4. In Markdown, the same guarantees read off the raw markup, because the
        raw markup is the only authoring surface a plain `.md` page has. */

  for (const region of regions(source, /<blocks-tabs\b/)) {
    /* 4a. The set is named. The tablist's aria-label is the only thing that
           says what is being chosen; without it a screen reader announces an
           unnamed tab list and the reader has to infer the question from the
           answers. */
    const named = /<blocks-tabs\b[^>]*\blabel\s*=\s*"\s*[^"\s][^"]*"/.test(region.text);

    if (!named) {
      throw new Error(
        [
          `<blocks-tabs> has no label (${where(region.index)}).`,
          'The label names the whole set, which is the question the tabs are answers to: label="Platform" rather than the reader having to infer it from "iOS" and "Android".',
          "It becomes the tab list's accessible name, and without it the group announces as unnamed.",
          "See docs/components/tabs.md.",
        ].join(" "),
      );
    }

    /* 4b. Two panels, for the reason the `.mdx` rule gives. */
    const panels = countOf(region.text, /class\s*=\s*"[^"]*\bblocks-tabs__panel\b[^"]*"/);

    if (panels < 2) {
      throw new Error(
        [
          `A <blocks-tabs> has ${panels === 0 ? "no panels" : "a single panel"} (${where(region.index)}).`,
          "One tab is not a choice: the picker would be a single button that cannot be moved off, and with the script blocked it is a heading with a border around it.",
          'Write at least two <section class="blocks-tabs__panel">, or use a disclosure if the point is to fold one block of content away.',
          "See docs/components/tabs.md.",
        ].join(" "),
      );
    }

    /* 4c. Every panel opens with a heading. This is the load-bearing one.

           The heading IS the tab's name: the runtime reads its text to build
           the button, and hides it afterwards because the button is then the
           same word. A panel that lost its heading therefore fails twice
           over, once with the script (the set refuses to upgrade, so the
           reader gets the plain sections) and once without it (an unlabelled
           block of content in a run of labelled ones). */
    const headings = countOf(region.text, /class\s*=\s*"[^"]*\bblocks-tabs__heading\b[^"]*"/);

    if (headings < panels) {
      throw new Error(
        [
          `A <blocks-tabs> has ${panels} panels and only ${headings} of them open with a heading (${where(region.index)}).`,
          "The heading is the tab's name: the script reads its text to build the button and then hides it, because at that point the button is the same word.",
          "Without it there is no name to build a tab from, so the set stays a plain run of sections, and one of those sections has nothing saying what it is.",
          'Give each panel a heading carrying class="blocks-tabs__heading". Copy the whole block from docs/components/tabs.md rather than trimming an existing one.',
        ].join(" "),
      );
    }
  }

  /* 5. Whether this page needs the tabs runtime at all. Read from the source
        rather than guessed, so a page with no tab set ships none of it. */
  return /<blocks-tabs\b/.test(source);
}
