/*
  The rules an outcome has to satisfy, in one place, self-contained
  (conventions §8): accessibility invariants are build errors with corrective
  messages, not lint warnings. Ported from the source site's
  editorial-guards.ts, where the reasoning was earned the hard way — there
  are two authoring paths, and a rule enforced on only one of them is not a
  rule.

  Component-rendered outcomes get assertOutcome() on their own props, so a
  bad prop fails at the file that set it. Hand-written outcome markup —
  markdown pipelines where no component layer exists — gets
  assertOutcomeMarkup(), which reads the raw source string and refuses an
  outcome that lost a part. Component-capable pipelines (`.mdx`) run the same
  function with format "mdx", where hand-written outcome markup is refused
  outright: MDX passes literal HTML straight through, so nothing would run
  the empty-part and punctuation refusals on it — the component is the only
  path those guarantees can reach.

  WHAT IS GUARANTEED, and why it is a build error rather than a review
  comment: an outcome keeps all three of its parts. A figure with no baseline
  is not a result, it is a number, and the failure mode the component exists
  to prevent is exactly the one that looks finished — "+340%" in large type
  with nothing saying 340% of what, since when. It is precisely the version
  that gets written when the real comparison turns out to be inconvenient,
  so the omission must be a build error rather than a rhetorical choice
  nobody notices. It reads as evidence while carrying none, and to a screen
  reader a partless stat is worse still: a figure and a caption in separate
  blocks are two fragments with nothing joining them into a claim.

  WHAT THIS DELIBERATELY DOES NOT DO is parse HTML. The checks below are
  counts and per-tag attribute reads over a source string. The cost is stated
  plainly: the counting half can tell you a body has three outcomes and only
  two bases, and it cannot tell you which of the three is bare. The message
  says so and names the file, which is enough to find it in a file that is
  being edited by the person reading the error. (For the same reason, class
  attributes are matched double-quoted — the shape every documented copy
  block uses — so a hand-rolled single-quoted attribute is simply not
  counted rather than miscounted.)

  Everything reads class attributes the same way: one scan collects each
  tag's class list, and membership is exact token equality against the split
  list — never a substring or word-boundary match. A single definition of
  "is an outcome" matters more than which definition: an earlier draft
  counted openers with /\bblocks-outcome\b/, whose trailing \b happily
  matches on into a consumer's `blocks-outcome-note`, so the count and the
  root-element check disagreed about what they were checking and an
  unrelated class failed the build.
*/

/** Frames a build failure so it names the component and the offending block. */
function fail(component: string, subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. This reads
     the same in a terminal and in the browser overlay. */
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * Text that has to say something.
 *
 * Required props already stop an omission, so this is aimed at the one an
 * omission cannot reach: a prop wired to a value that turned out to be an
 * empty string, which type-checks and renders an empty element — and an
 * outcome with an empty part is the fragment stat this component exists to
 * prevent.
 */
function assertText(component: string, subject: string, field: string, value: unknown): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(component, subject, [
      `${field} is required and cannot be empty.`,
      "It is one of the parts that makes this block readable without seeing it.",
    ]);
  }
}

/**
 * A metric that states what it measures and what it is measured against.
 *
 * `basis` is the field this component exists for. A percentage with no
 * period and no baseline is the standard failure of a stat block, and it is
 * worse than no number at all, because it reads as evidence while carrying
 * none. The punctuation refusal below is the block's second contract: the
 * markup writes the comma between the parts and the full stop at the end,
 * so an author supplying either produces "verifications,, against" or a
 * doubled stop. Refused rather than silently trimmed — quietly editing
 * someone's copy is how a component ends up with a rule nobody knows about.
 */
export function assertOutcome(value: string, label: string, basis: string): void {
  assertText("Outcome", `value: ${value || "(empty)"}`, "value", value);
  assertText("Outcome", `value: ${value}`, "label", label);

  if (typeof basis !== "string" || basis.trim() === "") {
    fail("Outcome", `value: ${value}`, [
      "basis is required and cannot be empty.",
      "A figure with no baseline and no period is a number rather than a result.",
      'Say what it is measured against, or over what span: "against the 2022 baseline", "over six months of live traffic".',
    ]);
  }

  for (const [field, text] of [
    ["label", label],
    ["basis", basis],
  ] as const) {
    const trimmed = text.trim();
    if (/[.,;:]$/.test(trimmed)) {
      fail("Outcome", `value: ${value}`, [
        `${field} ends in punctuation ("${trimmed}").`,
        "The block writes the comma between the parts and the full stop at the end, so this would double it.",
        "Drop the trailing character.",
      ]);
    }
  }
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the outcome HTML because no
   component is available to them. Call assertOutcomeMarkup(entry.body, file)
   from the page template or content loader; it throws with a corrective
   message on the first violation and is a no-op on a body with no outcomes,
   so it is safe to run over everything.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented outcome snippet — this very
 * markup, quoted in a post about the kit — does not trip the rules on its
 * own examples.
 *
 * Line by line rather than one regex, because a regex for nested and
 * unbalanced fences is unreadable and this is the kind of thing that has to
 * be obviously correct. Content is replaced with blank lines rather than
 * deleted so reported line numbers still point at the real line. Indented
 * code blocks are not stripped: catching them properly means tracking
 * whether the previous block was a list item, and outcome markup indented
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

/** Each part that must appear at least as many times as the root class does.
    Matched as exact class-list tokens — the same definition the root check
    uses — so `blocks-outcome__value-anything` is somebody else's class, not
    a miscounted part. */
const PARTS: { className: string; missing: string }[] = [
  {
    className: "blocks-outcome__value",
    missing: 'its figure (class="blocks-outcome__value").',
  },
  {
    className: "blocks-outcome__label",
    missing: 'what the figure measures (class="blocks-outcome__label").',
  },
  {
    className: "blocks-outcome__basis",
    missing:
      'its baseline or period (class="blocks-outcome__basis"). A figure with neither is a number rather than a result: it reads as evidence while carrying none.',
  },
];

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Counted rather than parsed — see the header for what that buys and what it
 * costs. In `md`, two checks:
 *
 * 1. Every outcome keeps its parts: as many values, labels, and bases as
 *    outcomes. The basis count is the one this file exists for.
 * 2. Every outcome is a `<p>`, checked per tag rather than by count, because
 *    the element is the mechanism: three spans inline in one paragraph is
 *    what makes assistive technology read a single claim with its own
 *    punctuation rather than three sibling fragments — "Forty one percent."
 *    "Failed verifications." Two fragments, no claim. A `<div>` holding
 *    three blocks passes every counting rule while breaking exactly that.
 *
 * In `mdx`, hand-written outcome markup is refused outright, because the
 * checks above are the weaker half of the contract: only the component runs
 * the empty-part and trailing-punctuation refusals, and an MDX file has the
 * component available, so there the component is the only correct spelling.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty
 *               is a no-op, so this can run over a whole collection.
 * @param file   What to call the file in the error, e.g.
 *               `src/content/posts/${id}.md` — the message must name the
 *               file to open (conventions §8).
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and points at <Outcome> instead.
 */
export function assertOutcomeMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = classedTags(source);

  if (format === "mdx") {
    /* Hand-written outcome markup in a component file. MDX passes literal
       HTML straight through as JSX, so nothing checks that an outcome kept
       a non-empty basis or held its punctuation contract — those refusals
       run in the component's frontmatter, and only the component runs them.
       Any element wearing the block's classes counts, root or part: a lone
       part span is not a smaller outcome, it is a fragment. */
    const raw = tags.find((hit) =>
      hit.classes.some((name) => name === "blocks-outcome" || name.startsWith("blocks-outcome__")),
    );

    if (raw) {
      throw new Error(
        [
          `An outcome is written as raw markup in a component file (${file} line ${lineOf(source, raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that it kept the parts that make the figure a result — the empty-part and trailing-punctuation refusals only run inside the component.",
          'Use <Outcome value="..." label="..." basis="..." /> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/outcome.md.",
        ].join(" "),
      );
    }

    return;
  }

  /* An outcome is an element whose class list contains the bare block name,
     as an exact token — the one definition every check below shares. */
  const outcomes = tags.filter((hit) => hit.classes.includes("blocks-outcome"));
  if (outcomes.length === 0) return;

  for (const part of PARTS) {
    const found = tags.filter((hit) => hit.classes.includes(part.className)).length;
    if (found >= outcomes.length) continue;

    throw new Error(
      [
        `${file} has ${outcomes.length} outcome${outcomes.length === 1 ? "" : "s"} and only ${found} of them ${found === 1 ? "carries" : "carry"} ${part.missing}`,
        "Copy the whole block from docs/components/outcome.md rather than trimming an existing one.",
      ].join(" "),
    );
  }

  for (const hit of outcomes) {
    if (hit.tag === "p") continue;

    throw new Error(
      [
        `class="blocks-outcome" sits on a <${hit.tag}> rather than a <p> (${file} line ${lineOf(source, hit.index)}).`,
        "The paragraph is the mechanism: value, label, and basis are inline spans of one <p>, which is what makes assistive technology read one sentence — figure, measure, baseline, full stop — instead of three sibling fragments.",
        "Change the element to <p> and keep the three spans inline inside it.",
        "See docs/components/outcome.md for the full copy block.",
      ].join(" "),
    );
  }
}
