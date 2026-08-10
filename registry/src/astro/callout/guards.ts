/*
  The rules a callout has to satisfy, in one place, self-contained
  (conventions §8): accessibility invariants are build errors with corrective
  messages, not lint warnings. Ported from the source site's
  editorial-guards.ts, where the reasoning was earned the hard way — there
  are two authoring paths, and a rule enforced on only one of them is not a
  rule.

  Component-rendered callouts get assertions on their own props, so a bad
  prop fails at the file that set it. Hand-written callout markup — markdown
  pipelines where no component layer exists — gets assertCalloutMarkup(),
  which reads the raw source string and refuses a callout that lost one of
  its non-colour channels.

  WHAT IS GUARANTEED, and why it is a build error rather than a review
  comment: the whole point of the variants is that a reader who cannot
  separate the hues still knows which kind of block they are in. The drawing
  and the printed word are not garnish on top of a colour — they ARE the
  signal. A callout copied from another one and stripped down to its box is
  the likely way that gets lost, and it is invisible in a diff and invisible
  on screen to the person writing it.

  WHAT THIS DELIBERATELY DOES NOT DO is parse HTML. The checks below are
  counts and per-tag attribute reads over a source string, which means a
  callout can hold arbitrary nested markup without this file needing to
  understand any of it. The cost is stated plainly: it can tell you a body
  has three callouts and only two labels, and it cannot tell you which of the
  three is bare. The message says so and names the file, which is enough to
  find it in a file that is being edited by the person reading the error.
  (For the same reason, class attributes are matched double-quoted — the
  shape every documented copy block uses — so a hand-rolled single-quoted
  attribute is simply not counted rather than miscounted.)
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
 * empty string, which type-checks and renders an empty element — and a blank
 * callout label is exactly the colour-only callout the component exists to
 * prevent.
 */
export function assertText(
  component: string,
  subject: string,
  field: string,
  value: unknown,
): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(component, subject, [
      `${field} is required and cannot be empty.`,
      "It is one of the parts that makes this block readable without seeing it.",
    ]);
  }
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the callout HTML because no
   component is available to them. Call assertCalloutMarkup(entry.body, file)
   from the page template or content loader; it throws with a corrective
   message on the first violation and is a no-op on a body with no callouts,
   so it is safe to run over everything.
   -------------------------------------------------------------------------- */

/** Counts non-overlapping matches without building the array. */
function countOf(source: string, pattern: RegExp): number {
  return (source.match(pattern) ?? []).length;
}

/**
 * Blanks fenced and inline code so a documented callout snippet — this very
 * markup, quoted in a post about the kit — does not trip the rules on its
 * own examples.
 *
 * Line by line rather than one regex, because a regex for nested and
 * unbalanced fences is unreadable and this is the kind of thing that has to
 * be obviously correct. Content is replaced with blank lines rather than
 * deleted so reported line numbers still point at the real line. Indented
 * code blocks are not stripped: catching them properly means tracking
 * whether the previous block was a list item, and callout markup indented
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

/** What opens a callout, and what gets counted. `\b` cannot match into
    `blocks-callout__…` or `blocks-callout--…` extensions from the bare name
    (`_` is a word character; `--` classes co-occur with the bare class in
    the same attribute), so one match is one callout element. */
const OPENER = /class\s*=\s*"[^"]*\bblocks-callout\b[^"]*"/g;

/** Each part that must appear at least as many times as the opener does. */
const PARTS: { pattern: RegExp; missing: string }[] = [
  {
    pattern: /class\s*=\s*"[^"]*\bblocks-callout__mark\b[^"]*"/g,
    missing:
      'its icon (class="blocks-callout__mark"). The drawing and the word are the two things that tell a reader which kind of callout this is without relying on colour.',
  },
  {
    pattern: /class\s*=\s*"[^"]*\bblocks-callout__label\b[^"]*"/g,
    missing:
      'its visible label (class="blocks-callout__label"). Without the word, the only thing left saying "warning" rather than "note" is a border, which is not a cue.',
  },
];

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Counted rather than parsed — see the header for what that buys and what it
 * costs. Two checks:
 *
 * 1. Every callout keeps its parts: as many marks and labels as callouts.
 * 2. Every callout says which kind it is, checked per tag rather than by
 *    count, because the variant lives on the opening tag itself and a bare
 *    `class="blocks-callout"` is the one shape that would otherwise pass
 *    every counting rule while rendering an unnamed box.
 *
 * @param body The raw source string (e.g. `entry.body`). Undefined/empty is
 *             a no-op, so this can run over a whole collection.
 * @param file What to call the file in the error, e.g.
 *             `src/content/posts/${id}.md` — the message must name the file
 *             to open (conventions §8).
 */
export function assertCalloutMarkup(body: string | undefined, file: string): void {
  if (!body) return;

  const source = stripCode(body);

  const callouts = countOf(source, new RegExp(OPENER.source, "g"));
  if (callouts === 0) return;

  for (const part of PARTS) {
    const found = countOf(source, new RegExp(part.pattern.source, "g"));
    if (found >= callouts) continue;

    throw new Error(
      [
        `${file} has ${callouts} callout${callouts === 1 ? "" : "s"} and only ${found} of them ${found === 1 ? "carries" : "carry"} ${part.missing}`,
        "Copy the whole block from docs/components/callout.md rather than trimming an existing one.",
      ].join(" "),
    );
  }

  const tags = /class\s*=\s*"([^"]*\bblocks-callout\b[^"]*)"/g;
  let hit: RegExpExecArray | null;

  while ((hit = tags.exec(source)) !== null) {
    const attr = hit[1] ?? "";
    const classes = attr.split(/\s+/).filter(Boolean);
    /* Defensive: skip anything that is a part of a callout rather than a
       callout, however its author combined the classes. */
    if (classes.some((name) => name.startsWith("blocks-callout__"))) continue;
    if (classes.some((name) => /^blocks-callout--(note|warning|insight)$/.test(name))) continue;

    throw new Error(
      [
        `class="${attr}" does not say which kind of callout this is (${file} line ${lineOf(source, hit.index)}).`,
        "Add blocks-callout--note, blocks-callout--warning, or blocks-callout--insight.",
        "See docs/components/callout.md for the full copy block.",
      ].join(" "),
    );
  }
}
