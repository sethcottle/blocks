/*
  blocks — footnote-preview build-time guards.

  The rules a footnote has to satisfy, and the one heading the pipeline
  invents that a contents rail must not list. Accessibility and correctness
  invariants are BUILD ERRORS with corrective messages, not lint warnings
  (conventions §8): every message names the file, the line, and prints the
  fix.

  WHY THESE ARE GUARDS AT ALL. GFM footnote markup is generated, so it cannot
  be written malformed. What the `[^id]` syntax still allows is a class of
  mistake that is SILENT in the output and invisible in a diff — verified
  against both the remark-gfm (.mdx) and native .md pipelines before these
  rules were written:

  - A reference with no definition. `text.[^1]` with no `[^1]:` line renders
    the literal characters `[^1]` into the paragraph. Not a broken link, not
    a warning: four characters of punctuation in the middle of a sentence
    that read as a typo.
  - A definition nobody references. `[^unused]: ...` is dropped from the
    output entirely. The author's sentence is simply not on the page, and
    nothing anywhere says so.
  - A second definition of the same id. The first wins and the second is
    dropped, which is the copy-paste failure of writing two notes and
    publishing one.
  - An id containing whitespace. `[^my note]` is not footnote syntax at all
    and renders literally, exactly like the orphan case but for a reason an
    author cannot see by reading their own file.
  - Hand written footnote HTML. In `.mdx` literal HTML is JSX and reaches the
    output unchecked; in `.md` raw HTML passes through too. Either way it
    lands beside a generated list it is not part of, with ids that collide
    with the generated ones, so the backref jumps to the wrong reference.

  IDS ARE COMPARED CASE INSENSITIVELY, and that is a measured requirement
  rather than politeness: `[^Note]` resolves against `[^note]:` in both
  pipelines. A case sensitive guard would fail builds that render perfectly.

  WHAT THIS DELIBERATELY DOES NOT DO is parse Markdown. It reads the raw
  source string line-by-line, which is why it can name a line number without
  owning a parser.

  Self-contained on purpose: the source system shared its stripCode/lineOf
  helpers across several guard files; a registry item must install without
  siblings, so they are inlined here.
*/

/**
 * The heading shape Astro's content collections hand to a page
 * (`render(entry)` → `headings`). Structural rather than imported from
 * 'astro' so this file works in any project that can produce the same three
 * fields — and so installing the registry item never adds a type dependency.
 */
export interface FootnoteHeading {
  depth: number;
  slug: string;
  text: string;
}

/*
  The id both pipelines give the heading they invent above the notes.

  It is written as a literal id by mdast-util-to-hast rather than slugified
  from the word "Footnotes", so it is stable across both formats and is not
  subject to the duplicate-suffixing github-slugger applies to authored
  headings.
*/
const GENERATED_HEADING_SLUG = "footnote-label";

/**
 * The headings a contents rail should offer, with the invented one removed.
 *
 * The generated "Footnotes" <h2> is a real heading in the document, which is
 * correct, and it arrives in `headings` alongside the ones the author wrote,
 * which is not what a reader wants listed. Two things go wrong if it is left
 * in: the rail gains a row that is not a step in the argument, and the row
 * counts toward any "minimum headings before a rail appears" rule, so adding
 * a footnote to a two-section post conjures a contents list the author never
 * earned.
 *
 * Filter at the call site rather than inside the contents component: that
 * component's job is to render the headings it is handed, and it has no
 * reason to know one of its inputs is a byproduct of a different feature.
 *
 * Generic so an Astro `MarkdownHeading[]` passes through with its own type
 * intact.
 */
export function stripFootnoteHeading<T extends { slug: string }>(headings: T[]): T[] {
  return headings.filter((heading) => heading.slug !== GENERATED_HEADING_SLUG);
}

/* Every `[^...]` shape, including the ones that are not legal footnote ids.
   The charset is permissive on purpose: a reference whose id contains a
   space is one of the failures being caught, and a strict pattern would not
   match it to report it. */
const ANY_MARKER = /\[\^([^\]]+)\]/g;

/** A definition is a marker at the start of a line followed by a colon. */
const DEFINITION_LINE = /^ {0,3}\[\^([^\]]+)\]:/;

/** Markup only the pipeline is allowed to write. */
const GENERATED_MARKUP: { pattern: RegExp; what: string }[] = [
  { pattern: /data-footnote-ref/, what: "data-footnote-ref" },
  { pattern: /data-footnotes/, what: "data-footnotes" },
  { pattern: /data-footnote-backref/, what: "data-footnote-backref" },
  { pattern: /class\s*=\s*"[^"]*\bfootnotes\b[^"]*"/, what: 'class="footnotes"' },
];

interface Marker {
  /** Lower cased, because both pipelines resolve ids case insensitively. */
  key: string;
  /** As the author typed it, for the message. */
  raw: string;
  line: number;
}

/**
 * Blanks fenced and inline code while PRESERVING LINE COUNT, so `[^1]`
 * inside a regex sample in a code block is not read as a reference and
 * every reported line number still points at the author's real line.
 *
 * Indented code blocks are not stripped: catching them properly means
 * tracking whether the previous block was a list item, and an indented
 * continuation line inside a multi-paragraph footnote definition — which is
 * exactly how GFM continues a note — would be blanked by a naive rule.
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

/** 1-based line of a character index, honest because stripCode keeps lines. */
function lineOf(body: string, index: number): number {
  return body.slice(0, index).split("\n").length;
}

/**
 * Reads a content body and refuses the footnote mistakes that render
 * silently.
 *
 * Call it from the page template, before rendering — in Astro that is the
 * frontmatter of the page that renders the entry. (Calling it from a rehype
 * plugin does not reach `.md` on Astro's native processor, which runs no
 * plugin chain; the template is the one place both formats pass through.)
 *
 * Returns whether the body contains any footnote, which is what tells a
 * template whether to render <FootnotePreview /> at all: a page with no
 * notes ships none of the runtime.
 *
 * @param body The raw source, e.g. `entry.body`.
 * @param file The path the author should open, e.g.
 *   `src/content/posts/${entry.id}.md` — it is printed verbatim in every
 *   error. (The source system derived this from its own content layout; a
 *   kit cannot know yours, so you name the file.)
 */
export function assertFootnotes(body: string | undefined, file: string): boolean {
  if (!body) return false;

  const source = stripCode(body);
  const where = (line: number) => `${file} line ${line}`;

  /* 0. Markup that belongs to the pipeline. Checked before anything else,
        because a file with hand written footnote HTML in it will also trip
        the orphan rules below for confusing reasons. */
  for (const { pattern, what } of GENERATED_MARKUP) {
    const hit = pattern.exec(source);
    if (!hit) continue;

    throw new Error(
      [
        `${what} is written by hand (${where(lineOf(source, hit.index))}).`,
        "Footnote markup is generated by the Markdown pipeline in both `.md` and `.mdx`, so hand written markup lands beside a generated list it is not part of, sharing ids with it, which sends the back link to the wrong reference.",
        "Write [^1] where the note belongs and [^1]: the note at the end of the file instead.",
        "See the footnote-preview component doc.",
      ].join(" "),
    );
  }

  /* 1. Split the markers into definitions and references.

        Definition openers are blanked out with spaces of the same length
        before references are scanned, so `[^1]:` at the start of a line is
        counted once as a definition rather than also as a reference to
        itself. Same length matters: every index after it still points at the
        character it did, which is what lets lineOf report a real line. */
  const definitions: Marker[] = [];

  const scannable = source
    .split("\n")
    .map((line, index) => {
      const hit = DEFINITION_LINE.exec(line);
      if (!hit) return line;

      const raw = hit[1] ?? "";
      definitions.push({ key: raw.trim().toLowerCase(), raw, line: index + 1 });

      /* The colon is kept so the blanked run is not mistaken for a list
         marker by anything reading this later; only the bracketed part is
         erased. */
      return " ".repeat(hit[0].length - 1) + ":" + line.slice(hit[0].length);
    })
    .join("\n");

  const references: Marker[] = [];
  /* ANY_MARKER is module scope and global, so it carries a lastIndex between
     calls, and matchAll seeds its own cursor from that value rather than from
     zero (it never writes back to it). One call per file, so the reset is what
     stops any future `.exec` on this regex from silently moving where the
     second file starts being read. */
  ANY_MARKER.lastIndex = 0;

  for (const hit of scannable.matchAll(ANY_MARKER)) {
    references.push({
      key: (hit[1] ?? "").trim().toLowerCase(),
      raw: hit[1] ?? "",
      line: lineOf(scannable, hit.index),
    });
  }

  if (definitions.length === 0 && references.length === 0) return false;

  /* 2. An id with whitespace in it is not footnote syntax. Reported before
        the orphan rules, because it is the reason both halves of the pair
        would otherwise be reported as orphans of each other. */
  for (const marker of [...references, ...definitions]) {
    if (!/\s/.test(marker.raw)) continue;

    throw new Error(
      [
        `[^${marker.raw}] is not a footnote id (${where(marker.line)}).`,
        "A footnote id cannot contain spaces, and one that does is not recognised as footnote syntax at all: the brackets render into the sentence as literal text.",
        `Use a single word, for example [^${marker.raw.trim().split(/\s+/).join("-")}].`,
        "See the footnote-preview component doc.",
      ].join(" "),
    );
  }

  /* 3. Two definitions of one id. The second is dropped in silence. */
  const seen = new Map<string, number>();

  for (const definition of definitions) {
    const first = seen.get(definition.key);

    if (first !== undefined) {
      throw new Error(
        [
          `[^${definition.raw}] is defined twice in ${file}, on line ${first} and again on line ${definition.line}.`,
          "Only the first definition is rendered and the second is dropped, so one of these two notes would never appear on the page.",
          "Give the second note its own id.",
          "See the footnote-preview component doc.",
        ].join(" "),
      );
    }

    seen.set(definition.key, definition.line);
  }

  /* 4. A reference with nothing to point at. */
  const defined = new Set(definitions.map((definition) => definition.key));

  for (const reference of references) {
    if (defined.has(reference.key)) continue;

    throw new Error(
      [
        `[^${reference.raw}] has no definition (${where(reference.line)}).`,
        "An undefined reference is not rendered as a broken link, it is rendered as the literal characters [^" +
          reference.raw +
          "] in the middle of the sentence, which reads as a typo rather than as a missing note.",
        `Add a definition line: [^${reference.raw}]: the text of the note.`,
        "See the footnote-preview component doc.",
      ].join(" "),
    );
  }

  /* 5. A note nobody cites. Dropped from the output entirely, so the
        writing is simply absent with nothing reporting it. */
  const cited = new Set(references.map((reference) => reference.key));

  for (const definition of definitions) {
    if (cited.has(definition.key)) continue;

    throw new Error(
      [
        `[^${definition.raw}] is defined but never referenced (${where(definition.line)}).`,
        "A note with no reference is dropped from the rendered page entirely, so this sentence would not appear anywhere and nothing would say it had gone.",
        `Add [^${definition.raw}] at the point in the text the note belongs to, or delete the definition.`,
        "See the footnote-preview component doc.",
      ].join(" "),
    );
  }

  return true;
}
