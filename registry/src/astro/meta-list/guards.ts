/*
  The rules a meta list has to satisfy, in one place, self-contained
  (conventions §8): accessibility invariants are build errors with corrective
  messages, not lint warnings.

  WHAT IS GUARANTEED, and why each one refuses to build rather than warn:

  1. EVERY VALUE HAS A TERM. A <dd> with no <dt> is a fact with no name — the
     exact failure the <dl> exists to prevent, and the one that looks fine on
     screen because the reader infers the missing label from the column
     above it. An empty `label` is therefore refused, not rendered blank.

  2. AN ICON TERM STILL HAS ITS WORD. The glyph is drawn into the term slot
     and marked aria-hidden, so the label text is the ONLY thing pairing that
     value with what it means. It is always rendered — visually hidden by
     default, visible on request — and the component has no path that drops
     it. The source system's version of this rule protected the same thing
     from the other end (it refused an item that asked for an icon on a route
     that had passed nothing to draw it with); both refusals are here.

  3. NOTHING FOCUSABLE GOES INSIDE THE ICON. The icon wrapper is
     aria-hidden="true"; a focusable element inside an aria-hidden subtree is
     reachable by Tab and absent from the accessibility tree, which is a
     control with no name at all (WCAG 4.1.2). The slot is rendered to a
     string before it is injected precisely so this can be checked at build.

  4. A PROP THAT WOULD BE SILENTLY IGNORED IS AN ERROR. `iconLabel` without
     `icon` is the right pixels by accident and a dead prop in fact; refusing
     it is cheaper than the afternoon spent working out why the term never
     appeared.

  WHAT THIS DELIBERATELY DOES NOT DO is parse HTML in the markdown-side
  guard. The checks there are counts and per-tag attribute reads over a
  source string. The cost is stated plainly: the counting half can tell you a
  body has four pairs and only three values, and it cannot tell you which of
  the four is bare. The message says so and names the file, which is enough
  to find it in a file that is being edited by the person reading the error.
  (For the same reason, class attributes are matched double-quoted — the
  shape every documented copy block uses — so a hand-rolled single-quoted
  attribute is simply not counted rather than miscounted.)

  Class membership is exact token equality against the split class list,
  never a substring or word-boundary match, so a consumer's own
  `blocks-meta-list-note` is somebody else's class rather than a miscounted
  part (DECISIONS entry 13's rule, learned in outcome's guard).
*/

/** How an item's term is drawn. */
export type MetaIconLabel = "hidden" | "visible";

/** One term/value pair. Mirrored in MetaList.astro's Props. */
export interface MetaItem {
  /**
   * The term. Always document text: set in type by default, and kept as
   * visually hidden text beside the glyph when `icon` draws it instead.
   */
  label: string;
  /** The fact. An empty or whitespace-only value drops the whole pair. */
  value: string;
  /** Years, counts, versions — anything whose figures should line up. */
  tabular?: boolean;
  /**
   * Names a slot that draws the term as a glyph instead of setting it in
   * type. The slot's content is decorative by contract (the wrapper is
   * aria-hidden) because `label` is already the term's text.
   */
  icon?: string;
  /**
   * Whether the label stays visible beside the glyph. Only read with `icon`,
   * and supplying it without one is a build error rather than a silently
   * ignored prop.
   */
  iconLabel?: MetaIconLabel;
}

const COMPONENT = "MetaList";

/** Frames a build failure so it names the component and the offending item. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. This reads
     the same in a terminal and in the browser overlay. */
  throw new Error([`<${COMPONENT}> (${subject}):`, ...lines].join(" "));
}

/** What to call an item in an error before we know it has a usable label. */
function subjectFor(item: MetaItem, index: number): string {
  const label = typeof item?.label === "string" ? item.label.trim() : "";
  return label ? `item ${index + 1}, label: ${label}` : `item ${index + 1}`;
}

/**
 * Validates the props of every pair before any of them renders.
 *
 * Runs over the WHOLE array rather than the surviving subset, because a
 * malformed item whose value happens to be empty is still a mistake in the
 * author's data — dropping it silently would mean the guard's coverage
 * depended on which fields happened to be filled in.
 */
export function assertMetaItems(items: MetaItem[]): void {
  if (!Array.isArray(items)) {
    fail("items", [
      "items must be an array of { label, value } pairs.",
      "An empty array is fine — the component then renders nothing at all.",
    ]);
  }

  const iconSlots = new Map<string, number>();

  items.forEach((item, index) => {
    const subject = subjectFor(item, index);

    if (typeof item?.label !== "string" || item.label.trim() === "") {
      fail(subject, [
        "label is required and cannot be empty.",
        "It is the term half of a definition list: a value with no term is a fact with nothing saying what it is, which is exactly what this component exists to prevent.",
      ]);
    }

    if (typeof item.value !== "string") {
      fail(subject, [
        "value must be a string.",
        'Write the fact exactly as it should read ("2019–2024", "macOS, Windows"); an empty string is allowed and drops the pair entirely.',
      ]);
    }

    if (item.tabular !== undefined && typeof item.tabular !== "boolean") {
      fail(subject, ["tabular must be true or false."]);
    }

    if (item.icon !== undefined) {
      if (typeof item.icon !== "string" || item.icon.trim() === "") {
        fail(subject, [
          "icon must be the name of a slot that draws the term.",
          'Pass the glyph as slotted markup: <MetaList items={items}><svg slot="narration" aria-hidden="true" …/></MetaList>, with icon: "narration" on this item.',
        ]);
      }

      const seen = iconSlots.get(item.icon);
      if (seen !== undefined) {
        fail(subject, [
          `two items name the same icon slot ("${item.icon}"): item ${seen + 1} and item ${index + 1}.`,
          "A slot is drawn once; the second item would either duplicate the first one's markup — including any id inside it — or render nothing.",
          "Give each icon term its own slot name.",
        ]);
      }
      iconSlots.set(item.icon, index);
    }

    if (item.iconLabel !== undefined) {
      if (item.iconLabel !== "hidden" && item.iconLabel !== "visible") {
        fail(subject, [
          `iconLabel is "${String(item.iconLabel)}"; it must be "hidden" or "visible".`,
        ]);
      }

      if (item.icon === undefined) {
        fail(subject, [
          "iconLabel was set on an item with no icon, where it does nothing.",
          "Terms without an icon are visible text already — that is the default and the whole point.",
          'Either add icon: "<slot name>" or drop iconLabel.',
        ]);
      }
    }
  });
}

/*
  Anything that can take focus. The icon wrapper is aria-hidden="true", so a
  focusable element inside it is reachable by Tab and absent from the
  accessibility tree at the same time — a tab stop with no name, no role, and
  no way to know what activating it does (WCAG 4.1.2, and the "hidden
  focusable" failure every audit tool flags).

  This is the reason the slot is rendered to a string before it is injected:
  a plain <slot /> is opaque at build time and this rule could only have been
  a sentence in the documentation.
*/
const FOCUSABLE_PATTERNS: { test: RegExp; what: string }[] = [
  /* The boundary before `href` is whitespace OR a colon, because an icon
     slot is where a pasted SVG lands and SVG's legacy link form is
     `<a xlink:href="…">`. SVG 2 deprecates it in favour of plain `href` but
     requires engines to keep honouring it, and every current one does — so
     an exporter that still writes the namespaced form produces a real,
     focusable link, and `\shref` would have walked straight past it. A
     `data-href` is still not matched: the character before `href` there is a
     hyphen. */
  { test: /<a\b[^>]*[\s:]href\s*=/i, what: "a link (<a href> or <a xlink:href>)" },
  { test: /<button\b/i, what: "a <button>" },
  { test: /<(input|select|textarea)\b/i, what: "a form control" },
  { test: /<(iframe|object|embed)\b/i, what: "an embedded document" },
  { test: /<(details|summary)\b/i, what: "a <details> disclosure" },
  { test: /<(audio|video)\b[^>]*\scontrols\b/i, what: "a media player with controls" },
  /* Quoting is not assumed either: Astro's slot rendering normalises to
     double quotes, but the same patterns are worth being right about for a
     slot fed from a string a pipeline built. A negative tabindex is not a tab
     stop and is not matched — the first character after the quote (if any)
     must not be a hyphen. */
  { test: /\stabindex\s*=\s*["']?\s*[^-\s"'>]/i, what: 'a tabindex="0" (or positive) attribute' },
  { test: /\scontenteditable(?!\s*=\s*"false")/i, what: "a contenteditable region" },
];

/**
 * Refuses an icon term that draws nothing, or that draws something focusable.
 *
 * `html` is the rendered slot content. Astro gives it to the component as a
 * string (Astro.slots.render), which is what makes both checks possible at
 * build time rather than in a reviewer's head.
 *
 * @param label The item's label, so the message names the offending term.
 * @param name  The slot name the item asked for.
 * @param html  The slot's rendered HTML, or undefined when nothing was
 *              passed for that slot at all.
 */
export function assertIconSlot(label: string, name: string, html: string | undefined): void {
  const subject = `label: ${label}`;

  if (html === undefined || html.trim() === "") {
    fail(subject, [
      `this item asks for icon: "${name}", but nothing was passed in that slot.`,
      "The term would fall through to nothing at all: the right pixels by accident on a good day, and a column of values with no names on a bad one.",
      `Pass the glyph as slotted markup — <svg slot="${name}" aria-hidden="true" …/> — or drop the icon field and let the label set the term in type.`,
    ]);
  }

  /* Comments can hold anything (an SVG credit, a licence header) and are not
     rendered, so they cannot contribute a tab stop. Blank them before the
     scan so a commented-out example never fails a build. */
  const scannable = html.replace(/<!--[\s\S]*?-->/g, "");

  for (const pattern of FOCUSABLE_PATTERNS) {
    if (!pattern.test.test(scannable)) continue;

    fail(subject, [
      `the "${name}" icon slot contains ${pattern.what}.`,
      'The icon wrapper is aria-hidden="true" because the label is already the term\'s text, and a focusable element inside an aria-hidden subtree is reachable by Tab while absent from the accessibility tree — a tab stop with no name (WCAG 4.1.2).',
      "Put the glyph in the slot and put the link somewhere a reader can hear it: the value, or the prose around the strip.",
    ]);
  }
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the meta-list HTML because no
   component is available to them. Call assertMetaListMarkup(entry.body, file)
   from the page template or content loader; it throws with a corrective
   message on the first violation and is a no-op on a body with no meta list,
   so it is safe to run over everything.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented meta-list snippet — this very
 * markup, quoted in a post about the kit — does not trip the rules on its own
 * examples.
 *
 * Line by line rather than one regex, because a regex for nested and
 * unbalanced fences is unreadable and this is the kind of thing that has to be
 * obviously correct. Content is replaced with blank lines rather than deleted
 * so reported line numbers still point at the real line.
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

/** One tag with a (double-quoted) class attribute, split into what the checks
    below ask about. */
interface ClassedTag {
  /** Character index of the `<`, for line numbers in messages. */
  index: number;
  /** Tag name, lowercased. */
  tag: string;
  /** Everything between the tag name and the closing `>`. */
  attrs: string;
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
    source.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*?\sclass\s*=\s*"([^"]*)"[^>]*)>/g),
    (hit) => ({
      index: hit.index,
      tag: (hit[1] ?? "").toLowerCase(),
      attrs: hit[2] ?? "",
      classes: (hit[3] ?? "").split(/\s+/).filter(Boolean),
    }),
  );
}

const ROOT = "blocks-meta-list";
const TERM = "blocks-meta-list__term";
const LABEL = "blocks-meta-list__label";
const VALUE = "blocks-meta-list__value";
const ICON = "blocks-meta-list__icon";

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Counted rather than parsed — see the header for what that buys and costs.
 * In `md`, five checks:
 *
 * 1. The root is a `<dl>`. The element IS the mechanism: a grid of divs looks
 *    identical and reaches assistive technology as a run of unrelated
 *    strings, which is the failure the component was written to refuse.
 * 2. Terms are `<dt>` and values are `<dd>`. Same reason, one level down.
 * 3. Every term has a value and every value has a term (equal counts).
 * 4. Every term carries a label span. That span is the term's text in both
 *    forms — visible on a text term, visually hidden beside a glyph — so a
 *    term without one is either empty or an icon with no word.
 * 5. Every icon wrapper is aria-hidden. Without it the glyph competes with
 *    the label for the term's accessible name.
 *
 * In `mdx`, hand-written meta-list markup is refused outright, because the
 * checks above are the weaker half of the contract: only the component runs
 * the empty-label refusal and the focusable-icon refusal, and an MDX file has
 * the component available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty is
 *               a no-op, so this can run over a whole collection.
 * @param file   What to call the file in the error, e.g.
 *               `src/content/projects/${id}.md` — the message must name the
 *               file to open (conventions §8).
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and points at <MetaList> instead.
 */
export function assertMetaListMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = classedTags(source);

  if (format === "mdx") {
    /* Any element wearing the block's classes counts, root or part: a lone
       part is not a smaller meta list, it is a fragment. */
    const raw = tags.find((hit) =>
      hit.classes.some((name) => name === ROOT || name.startsWith(`${ROOT}__`)),
    );

    if (raw) {
      throw new Error(
        [
          `A meta list is written as raw markup in a component file (${file} line ${lineOf(source, raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that every value kept its term or that an icon term kept its word — those refusals only run inside the component.",
          "Use <MetaList items={[{ label: '…', value: '…' }]} /> instead.",
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/meta-list.md.",
        ].join(" "),
      );
    }

    return;
  }

  const roots = tags.filter((hit) => hit.classes.includes(ROOT));
  if (roots.length === 0) return;

  for (const hit of roots) {
    if (hit.tag === "dl") continue;

    throw new Error(
      [
        `class="${ROOT}" sits on a <${hit.tag}> rather than a <dl> (${file} line ${lineOf(source, hit.index)}).`,
        'The definition list is the mechanism: it is what makes assistive technology read "Role, Product Design Lead" as a term and its description instead of as two unrelated strings sitting near each other.',
        "A grid of divs looks identical and says nothing.",
        "See docs/components/meta-list.md for the full copy block.",
      ].join(" "),
    );
  }

  const terms = tags.filter((hit) => hit.classes.includes(TERM));
  const values = tags.filter((hit) => hit.classes.includes(VALUE));

  for (const [className, element, hits] of [
    [TERM, "dt", terms],
    [VALUE, "dd", values],
  ] as const) {
    const wrong = hits.find((hit) => hit.tag !== element);
    if (!wrong) continue;

    throw new Error(
      [
        `class="${className}" sits on a <${wrong.tag}> rather than a <${element}> (${file} line ${lineOf(source, wrong.index)}).`,
        `Inside a <dl>, only <${element}> carries the ${element === "dt" ? "term" : "description"} role that pairs it with its partner.`,
        "See docs/components/meta-list.md for the full copy block.",
      ].join(" "),
    );
  }

  if (terms.length !== values.length) {
    throw new Error(
      [
        `${file} has ${terms.length} meta-list term${terms.length === 1 ? "" : "s"} and ${values.length} value${values.length === 1 ? "" : "s"}; every term needs exactly one value and every value needs exactly one term.`,
        "A value with no term is a fact with nothing saying what it is, and a term with no value is a label for nothing.",
        "Copy the whole pair from docs/components/meta-list.md rather than trimming an existing one.",
      ].join(" "),
    );
  }

  const labels = tags.filter((hit) => hit.classes.includes(LABEL)).length;
  if (labels < terms.length) {
    throw new Error(
      [
        `${file} has ${terms.length} meta-list term${terms.length === 1 ? "" : "s"} and only ${labels} of them ${labels === 1 ? "carries its word" : "carry their word"} (class="${LABEL}").`,
        `The label span is the term's text in both forms — visible on a text term, and class="${LABEL} blocks-visually-hidden" beside a glyph — so a term without one is either empty or an icon nobody can hear.`,
        "See docs/components/meta-list.md for both copy blocks.",
      ].join(" "),
    );
  }

  const icons = tags.filter((hit) => hit.classes.includes(ICON));
  const bare = icons.find((hit) => !/\saria-hidden\s*=\s*"true"/i.test(hit.attrs));
  if (bare) {
    throw new Error(
      [
        `A meta-list icon is missing aria-hidden="true" (${file} line ${lineOf(source, bare.index)}).`,
        "The label span beside it is already the term's text; without aria-hidden the glyph's own title or alt text joins the term as a second, weaker name.",
        `Write it as <span class="${ICON}" data-blocks-part="meta-list-icon" aria-hidden="true">…</span>.`,
      ].join(" "),
    );
  }

  if (icons.length > terms.length) {
    throw new Error(
      [
        `${file} has ${icons.length} meta-list icon${icons.length === 1 ? "" : "s"} and only ${terms.length} term${terms.length === 1 ? "" : "s"} to hold them.`,
        "An icon outside a <dt> is a glyph floating next to a definition list rather than the term of a pair.",
        "See docs/components/meta-list.md for the icon-term copy block.",
      ].join(" "),
    );
  }
}
