/*
  The rules the prose hardening components enforce, in one place, because
  there are two authoring paths and a rule enforced on only one of them is
  not a rule.

  Accessibility invariants are BUILD ERRORS with corrective messages, not
  lint warnings (conventions §8). Every failure this file describes renders a
  page that looks completely fine in a diff, in review, and on screen — which
  is exactly why none of them can be left to review:

  - A DATA TABLE WITH NO NAME. This is the guard hole the audit found in the
    source directory: alt text, dimensions, tab-set labels, and callout
    channels were all build errors there, and an unlabelled table passed. A
    screen-reader user who lands in a table hears its shape ("table, 6
    columns, 14 rows") and its cells, and nothing about what it is a table
    OF. The wrapper this component adds makes it worse, not better, if the
    name is missing: a focusable scroll region with no name is a stop that
    announces nothing. So `caption` or `label` is required, exactly like
    `alt` or `decorative` on an image, and for the same reason.

  - A SITE URL THAT DOES NOT PARSE. It fails silently in the direction that
    looks fine: every link becomes external, every external link may open in
    a new tab, and nobody notices until a reader asks why the site keeps
    spawning windows.

  - A BLANK STRING WIRED INTO A NAME OR A DESCRIPTION. A required prop
    refuses an omission; nothing refuses an empty string arriving from a
    content collection, and an empty `aria-describedby` target is a promise
    of an explanation that never comes.

  - HAND-WRITTEN MARKUP ON THE COMPONENT-FREE PATH. Plain `.md` content has
    no components, so the same guarantees have to come from reading the
    source: a markdown table cannot carry a caption at all, and a literal
    `<pre>` outside the wrapper is the unconditional unnamed tab stop this
    bundle exists to remove.

  Deliberately self-contained — no imports — so the copied skin owns every
  line of its own enforcement, and framework-free: the same functions serve
  the Astro components, a plain object from any CMS, or a test.
*/

/* --------------------------------------------------------------------------
   COMPONENT SIDE
   -------------------------------------------------------------------------- */

/** Frames a build failure so it names the component and the offending
    subject. One line per sentence joined with spaces, not a code block:
    Astro collapses newlines when it reports a prerender failure, so a
    multi-line message arrives as a run-on either way. This reads the same in
    a terminal and in the browser overlay. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * A piece of text that has to say something.
 *
 * Aimed at the shape a type cannot catch: a prop wired to a value that
 * turned out to be an empty string. Every string these components take ends
 * up as an accessible name or a description, where empty is indistinguishable
 * from broken.
 */
export function assertProseText(
  component: string,
  prop: string,
  value: unknown,
  why: string,
): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(component, `${prop}=""`, [`${prop} is required and cannot be blank.`, why]);
  }
}

/**
 * A table has a name, and exactly one.
 *
 * `caption` renders a visible `<caption>`; `label` renders the same element
 * visually hidden, for a table whose surrounding prose already introduces it
 * and where a printed title would read as a repetition. Both are real
 * `<caption>` elements, so the TABLE is named for assistive technology
 * either way — the scroll wrapper then borrows that same text by reference,
 * which is why there is exactly one place the name lives and no way for two
 * names to disagree.
 */
export function assertTableName(
  component: string,
  caption: string | undefined,
  label: string | undefined,
): void {
  if (caption !== undefined && label !== undefined) {
    fail(component, "caption + label", [
      "caption and label were both set, and a table can only have one name.",
      "They render the same <caption> element — label is simply the visually hidden form — so passing both means two names that can disagree.",
      "Keep caption for a title readers should see, or label for one only assistive technology needs.",
    ]);
  }

  if (caption === undefined && label === undefined) {
    fail(component, "no caption", [
      "a table needs a name, and neither caption nor label was passed.",
      "A screen reader announces an unnamed table by its shape alone — 'table, 6 columns, 14 rows' — so the reader learns everything except what it is a table of, and the focusable scroll region around it would announce nothing at all.",
      'Pass caption="…" for a visible title, or label="…" to name it for assistive technology only (a real <caption>, visually hidden).',
    ]);
  }

  if (caption !== undefined) {
    assertProseText(
      component,
      "caption",
      caption,
      "It renders the table's <caption>, which is the table's accessible name and the scroll region's name.",
    );
  }

  if (label !== undefined) {
    assertProseText(
      component,
      "label",
      label,
      "It renders a visually hidden <caption>, which is the table's accessible name and the scroll region's name.",
    );
  }
}

/**
 * The configured site URL has to parse, because everything downstream of it
 * fails in the direction that looks fine.
 *
 * An unparseable value makes every absolute href external, which turns a
 * whole site's internal links into new-tab links announcing "(opens in a new
 * tab)" — a claim the document then keeps, wrongly, for every reader.
 */
export function assertSiteUrl(component: string, site: unknown): void {
  if (site === undefined || site === null || site === "") return;

  /* A non-string is refused rather than waved through. It arrives from the
     paths a type cannot see — a CMS field, a JSON config, an env var read
     into an object — and waving it through is the same silent failure as an
     unparseable string: no host, so every link is external. */
  if (typeof site !== "string") {
    fail(component, `site=${typeof site}`, [
      "site is not a string, so there is no URL to parse into a host.",
      "Every internal link would then be treated as external, and the ones that open in a new tab would announce it.",
      'Pass the origin as a string — site="https://example.com" — or the { url, hosts } object whose `url` is one.',
    ]);
  }

  try {
    new URL(site);
  } catch {
    fail(component, `site="${site}"`, [
      "site is not an absolute URL, so it cannot be parsed into a host.",
      "Every internal link would then be treated as external, and the ones that open in a new tab would announce it.",
      'Write the origin in full, e.g. site="https://example.com" (Astro projects can set `site` in astro.config and omit this prop).',
    ]);
  }
}

/**
 * The visible-mark option only means something on a link that actually opens
 * a new tab: a mark on a same-tab link is a symbol promising a behaviour the
 * link does not have, which is the sighted half of the same lie the hidden
 * text would tell.
 */
export function assertNewTabMark(component: string, mark: boolean, opensNewTab: boolean): void {
  if (mark && !opensNewTab) {
    fail(component, "mark without a new tab", [
      "mark was set on a link that does not open in a new tab.",
      "The mark is the visible half of the new-tab warning — its hidden half is the text inside the anchor — so on a same-tab link it promises a behaviour the link does not have.",
      "Set newTab to open external links in a new tab, or drop mark.",
    ]);
  }
}

/*
  A deterministic per-build id sequence, the same device as the figure
  component's nextFigureId: the ids minted here exist only to wire
  aria-labelledby/aria-describedby within one document, so they only have to
  be unique per page, and a counter keeps the built HTML byte-stable between
  builds — a randomUUID here would make every build a full-site diff and bury
  real changes.
*/
let proseId = 0;

export function nextProseId(): string {
  proseId += 1;
  return `blocks-prose-${proseId}`;
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For projects whose authors write content in component-free markdown. Call
   these from your content loader with the raw body and a DISPLAY PATH the
   author can open — the kit cannot know a consumer's content layout, and a
   guard message must name a file (the contract every markup guard in the kit
   shares).
   -------------------------------------------------------------------------- */

/** The served shape, printed in guard messages so the fix is copy-pasteable
    rather than a description of one. Kept on one line per element because
    Astro collapses newlines out of build errors anyway. */
const TABLE_FORM =
  '<blocks-prose-table class="blocks-prose-table" data-blocks-part="prose-table"> <div class="blocks-prose-table__scroll" data-blocks-part="prose-table-scroll" data-blocks-scroller role="group" tabindex="0" aria-labelledby="t1-caption" aria-describedby="t1-hint"> <table class="blocks-prose-table__table"><caption id="t1-caption" class="blocks-prose-table__caption">What this table shows</caption> …rows… </table> </div> <span id="t1-hint" class="blocks-visually-hidden" data-blocks-scroll-hint>Scrolls sideways. While it is focused, the arrow keys scroll it.</span> </blocks-prose-table>';

const PRE_FORM =
  '<blocks-prose-pre class="blocks-prose-pre" data-blocks-part="prose-pre"> <span id="c1-name" class="blocks-visually-hidden">Rust code</span> <span id="c1-hint" class="blocks-visually-hidden" data-blocks-scroll-hint>Scrolls sideways. While it is focused, the arrow keys scroll it.</span> <pre class="blocks-prose-pre__code" data-blocks-part="prose-pre-code" data-blocks-scroller role="group" tabindex="0" aria-labelledby="c1-name" aria-describedby="c1-hint"><code>…</code></pre> </blocks-prose-pre>';

/**
 * Blanks out fenced code blocks and inline code spans, so a post that
 * documents this very syntax does not fail on its own examples. Content is
 * replaced with blank lines rather than deleted so reported line numbers
 * still point at the real line.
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

    /* Indented code blocks are not stripped: catching them properly means
       tracking list context, and a <table> indented four spaces in a post is
       far more likely a real one that got over-indented than a code sample. */
    return line.replace(/`[^`\n]*`/g, "");
  });

  return out.join("\n");
}

function lineOf(body: string, index: number): number {
  return body.slice(0, index).split("\n").length;
}

/**
 * Whether the tag opened at `index` sits inside a `<blocks-prose-*>` wrapper.
 *
 * Nearest-opener-wins over the preceding source: an opener that is closer
 * than the last close means the position is inside one. Exact for markup
 * that does not nest, and nesting a prose wrapper inside a prose wrapper is
 * not a shape anything produces.
 */
function insideWrapper(source: string, index: number, tag: string): boolean {
  const before = source.slice(0, index);
  const opened = before.lastIndexOf(`<${tag}`);
  if (opened === -1) return false;
  return before.lastIndexOf(`</${tag}>`) < opened;
}

/**
 * Reads a content body and refuses the table mistakes the component refuses,
 * on the authoring path that has no component to refuse them.
 *
 * Two shapes fail:
 *
 * 1. **Markdown table syntax.** GFM tables cannot carry a `<caption>` — the
 *    syntax has nowhere to put one — so every table written that way is an
 *    unnamed table, and there is no prop to add. This is the one guard in
 *    the kit that refuses a piece of standard markdown, and it does so
 *    deliberately: the alternative is a whole content directory of tables
 *    that assistive technology can enter and not identify.
 * 2. **A hand-written `<table>`** that is not inside the wrapper, or that
 *    has no `<caption>` as its first child.
 *
 * @param body The raw markdown/HTML source.
 * @param file A display path for the error message — the file the author
 *             should open, e.g. `src/content/posts/my-post.md`.
 */
export function assertProseTableMarkup(body: string | undefined, file: string): void {
  if (!body) return;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${String(lineOf(source, index))}`;

  /*
    A GFM delimiter row: pipes, dashes, optional alignment colons, and
    nothing else. Requiring at least one pipe AND at least one dash is what
    keeps a thematic break (`---`) and a YAML fence out of the match, and
    what makes a false positive essentially impossible in prose.
  */
  const delimiter = /^[ \t]{0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/gm;
  for (const hit of source.matchAll(delimiter)) {
    if (!hit[0].includes("|") || !hit[0].includes("-")) continue;
    throw new Error(
      [
        `A markdown table has no caption, and its syntax cannot carry one (${where(hit.index)}).`,
        "An unnamed data table announces its shape and not its subject: a reader hears 'table, 6 columns, 14 rows' and has to infer what it is a table of from the cells.",
        "Write the table as HTML with a <caption> as the table's first child, inside the component's served markup:",
        TABLE_FORM,
        'In MDX, use <ProseTable caption="…"> instead, which writes all of that for you.',
      ].join(" "),
    );
  }

  for (const hit of source.matchAll(/<table\b[^>]*>/g)) {
    const at = where(hit.index);

    if (!insideWrapper(source, hit.index, "blocks-prose-table")) {
      throw new Error(
        [
          `This <table> is not inside a <blocks-prose-table> wrapper (${at}).`,
          "A wide table with nowhere to scroll widens the whole page, and a scroll box that only a pointer can reach fails WCAG 2.1.1 in engines that do not focus scrollers on their own.",
          "Wrap it:",
          TABLE_FORM,
        ].join(" "),
      );
    }

    const closed = source.indexOf("</table>", hit.index);
    const inner = source.slice(hit.index, closed === -1 ? undefined : closed);
    if (!/<caption\b/i.test(inner)) {
      throw new Error(
        [
          `This <table> has no <caption> (${at}).`,
          "An unnamed data table announces its shape and not its subject, and the scroll region around it borrows the caption for its own name, so without one the focusable wrapper announces nothing at all.",
          'Add <caption id="…" class="blocks-prose-table__caption">…</caption> as the table\'s first child and point the wrapper\'s aria-labelledby at it.',
          'If the title should not be visible, add the class "blocks-visually-hidden" to the caption — it is still the table\'s name.',
        ].join(" "),
      );
    }
  }
}

/**
 * Refuses a hand-written `<pre>` that is not inside the wrapper.
 *
 * Fenced code blocks are stripped before the scan, so this only ever sees a
 * literal `<pre>` an author typed — the case that arrives with no name, no
 * conditional tab stop, and (because prose stylesheets give every `<pre>`
 * `overflow-x: auto`) a scroll box a keyboard reader may not be able to
 * reach. Fences go through the pipeline instead, where `<ProsePre>` or the
 * wave-4 rehype plugin does this work.
 *
 * @param body The raw markdown/HTML source.
 * @param file A display path for the error message.
 */
export function assertProsePreMarkup(body: string | undefined, file: string): void {
  if (!body) return;

  const source = stripCode(body);

  for (const hit of source.matchAll(/<pre\b[^>]*>/g)) {
    if (insideWrapper(source, hit.index, "blocks-prose-pre")) continue;
    throw new Error(
      [
        `This <pre> is not inside a <blocks-prose-pre> wrapper (${file} line ${String(lineOf(source, hit.index))}).`,
        "Prose stylesheets give every <pre> overflow-x: auto, and a scroll container that only a pointer can reach fails WCAG 2.1.1 — while an unconditional tab stop on one that fits is keyboard noise in the middle of an article.",
        "Wrap it, so the stop exists exactly when there is something to scroll and announces what it is:",
        PRE_FORM,
        "A fenced code block needs none of this: it goes through the pipeline, where <ProsePre> writes it.",
      ].join(" "),
    );
  }
}
