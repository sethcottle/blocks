/*
  The rules a product shelf has to satisfy, in one place, self-contained
  (conventions §8), plus the shelf's strings surface — a component whose core
  behaviour holds no strings hosts them beside its guards (DECISIONS.md entry
  16).

  WHAT IS GUARANTEED:

  1. THE SHELF HAS A NAME, and it is a real heading. `heading` XOR `label`,
     one of them required, blanks refused — the same shape prose-table's
     caption/label pair takes and for the same reason. The name does two jobs
     at once: it is the heading a reader navigates the page by, and it is what
     `aria-labelledby` points the scroll region at, so one piece of document
     text names both and they cannot drift apart. A shelf with no name is a
     tab stop that announces "group" and nothing else — the audited gap in
     the source component, where the region's label was a page-level string
     rather than the heading beside it.

  2. THE HEADING LEVEL IS THE AUTHOR'S. A shelf must not dictate the page
     outline, so the level is a prop and an out-of-range one is refused
     rather than silently rendered as <h2>. There is no "none": the name is
     load-bearing here in a way a card's is not.

  3. THE OPERATING INSTRUCTIONS ARE NOT BLANK. `scrollHint` is the scroll
     region's `aria-describedby` target, so an empty one promises an
     explanation that never arrives; `scrollKeys` is the sentence the runtime
     appends once Home and End actually work. Both are translatable and
     neither may be emptied.

  WHAT THIS DELIBERATELY DOES NOT CHECK is the slot. Astro renders slot
  content after the component's frontmatter has run, so a build-time read of
  "what is on this shelf" is not available here without rendering the slot to
  a string and re-emitting it — which would put the consumer's own markup
  through a `set:html` round trip to buy a check the card already runs on
  itself. Every disclosure rule lives in product-card's guards, where the
  card's props are, and the shelf trusts its children exactly as a <ul>
  trusts its <li>s. The doc says so under Anti-patterns rather than leaving
  it to be discovered.
*/

/** The heading element the shelf's name is rendered as. */
export type ProductShelfHeadingLevel = 2 | 3 | 4 | 5 | 6;

/** Every human-readable string the component contributes (conventions §6). */
export interface ProductShelfStrings {
  /**
   * The scroll region's description, served as visually hidden document text.
   * It must be TRUE WITHOUT JAVASCRIPT, because it ships in the served HTML:
   * a focused scroll container answers the arrow keys on its own, so that is
   * what this sentence promises.
   */
  scrollHint: string;
  /**
   * The sentence appended to {@link scrollHint} once the behaviour attaches,
   * because Home and End are block-axis keys that do nothing on an
   * inline-axis scroller until the runtime implements them. Served in a data
   * attribute rather than held in the bundle, so it translates with the page.
   */
  scrollKeys: string;
  /**
   * The shelf's own disclosure, used when `disclosure` is passed as `true`
   * rather than as a sentence. Deliberately worded for a GROUP — a shelf of
   * links, not one link — because the card-level default speaks about a
   * single product and would read as a mistake above a row of six.
   */
  disclosure: string;
}

export const PRODUCT_SHELF_STRINGS: ProductShelfStrings = {
  scrollHint: "Scrolls sideways. While it is focused, the arrow keys scroll it.",
  scrollKeys: "Home and End jump to its ends.",
  disclosure: "Paid links: if you buy through them, we earn a commission.",
};

/**
 * Merges caller strings over the defaults, one entry at a time.
 *
 * A plain spread would let an explicit-undefined entry — legal under
 * `Partial<ProductShelfStrings>`, and what a template writes when it forwards
 * an optional prop — clobber a default and describe the scroll region with
 * nothing at all (DECISIONS.md entry 11).
 */
export function mergeProductShelfStrings(
  overrides?: Partial<ProductShelfStrings>,
): ProductShelfStrings {
  const merged: ProductShelfStrings = { ...PRODUCT_SHELF_STRINGS };
  if (!overrides) return merged;

  for (const key of Object.keys(merged) as (keyof ProductShelfStrings)[]) {
    const value = overrides[key];
    if (typeof value === "string") merged[key] = value;
  }

  return merged;
}

const COMPONENT = "ProductShelf";

/** Frames a build failure so it names the component and the offending prop. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. */
  throw new Error([`<${COMPONENT}> (${subject}):`, ...lines].join(" "));
}

const HEADING_LEVELS: ProductShelfHeadingLevel[] = [2, 3, 4, 5, 6];

/** Validates the shelf's props. Called from ProductShelf.astro's frontmatter. */
export function assertProductShelf(options: {
  heading?: unknown;
  label?: unknown;
  headingLevel: unknown;
  strings: ProductShelfStrings;
}): void {
  const heading = typeof options.heading === "string" ? options.heading.trim() : "";
  const label = typeof options.label === "string" ? options.label.trim() : "";

  if (options.heading !== undefined && options.label !== undefined) {
    fail("heading / label", [
      "both heading and label are set; they are the same element and only one may be.",
      "`heading` renders the shelf's name visibly; `label` renders the identical heading with .blocks-visually-hidden, for a shelf the surrounding prose already introduces.",
      "Two names for one region can disagree, which is why this is refused rather than resolved in favour of one of them.",
    ]);
  }

  if (heading === "" && label === "") {
    fail("heading / label", [
      "a shelf needs a name: pass heading (visible) or label (visually hidden).",
      'The name does two jobs — it is the heading a reader navigates the page by, and it is what aria-labelledby points the scroll region at. Without it a keyboard reader lands on a tab stop that announces "group" and nothing else, which is the failure this component was extracted to fix.',
      'Write <ProductShelf heading="Power banks"> — or label="Power banks" if the paragraph above already says it.',
    ]);
  }

  if (!HEADING_LEVELS.includes(options.headingLevel as ProductShelfHeadingLevel)) {
    fail("headingLevel", [
      `headingLevel is ${JSON.stringify(options.headingLevel)}; it must be 2, 3, 4, 5, or 6.`,
      "A shelf must not dictate the page outline: pick the level that sits under whatever heading introduces this part of the article.",
      "There is deliberately no \"none\" — unlike a card's name, the shelf's name is what its scroll region is called, so it cannot be demoted out of the outline without leaving the region anonymous.",
    ]);
  }

  if (options.strings.scrollHint.trim() === "") {
    fail("strings.scrollHint", [
      "the scroll region's description is empty.",
      "It is the aria-describedby target of a tab stop whose whole purpose needs explaining: a reader who lands on the shelf hears its name and, without this, nothing about how to move it.",
      'Translate it rather than emptying it: strings={{ scrollHint: "Défile horizontalement. …" }}',
    ]);
  }

  if (options.strings.scrollKeys.trim() === "") {
    fail("strings.scrollKeys", [
      "the Home/End sentence is empty.",
      "The runtime appends it to the description once those keys actually work — they are block-axis keys that do nothing on an inline scroller until the behaviour implements them — so emptying it hides a capability rather than removing one.",
      'Translate it rather than emptying it: strings={{ scrollKeys: "Début et Fin sautent aux extrémités." }}',
    ]);
  }
}

/* --------------------------------------------------------------------------
   DETERMINISTIC IDS

   One counter per build, so the heading's id and the viewport's
   aria-labelledby agree and built HTML stays byte-stable between builds (the
   figure component's nextFigureId device).
   -------------------------------------------------------------------------- */

let sequence = 0;

/** The next `blocks-product-shelf-N` id stem. */
export function nextProductShelfId(): string {
  sequence += 1;
  return `blocks-product-shelf-${sequence}`;
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the shelf markup because no
   component is available to them. Call assertProductShelfMarkup(entry.body,
   file) from the page template or content loader; it throws with a corrective
   message on the first violation and is a no-op on a body with no shelf, so
   it is safe to run over everything.

   Counted rather than parsed: the checks are per-tag attribute reads over a
   source string. Class attributes are matched double-quoted — the shape every
   documented copy block uses — so a hand-rolled single-quoted attribute is
   simply not counted rather than miscounted. Class membership is exact token
   equality against the split class list (DECISIONS.md entry 13's rule).
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented shelf snippet — this very
 * markup, quoted in a post about the kit — does not trip the rules on its own
 * examples. Content is replaced with blank lines rather than deleted so
 * reported line numbers still point at the real line.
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

/** One tag with a (double-quoted) class attribute. */
interface ClassedTag {
  index: number;
  tag: string;
  attrs: string;
  classes: string[];
}

/**
 * Every tag in the source that carries a class attribute, from one scan.
 *
 * The class attribute must follow whitespace (`\s`), so a `data-class="…"`
 * cannot be misread as a class attribute by matching on its tail. matchAll
 * rather than an exec loop: spec-guaranteed advance past each match and no
 * assignment-in-condition (DECISIONS.md entry 8).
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

const ROOT = "blocks-product-shelf";
const VIEWPORT = "blocks-product-shelf__viewport";
const TRACK = "blocks-product-shelf__track";
const HINT = "blocks-product-shelf__hint";

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * In `md`, five checks:
 *
 * 1. The root is the `<blocks-product-shelf>` custom element. A `<div>` in
 *    its place gets no behaviour at all — no Home/End, no focus reveal, and
 *    no removal of a tab stop that has nothing to scroll.
 * 2. The viewport carries `data-blocks-scroller`, the runtime's markup
 *    contract. Without it the behaviour attaches to nothing and leaves the
 *    served state exactly as written, silently.
 * 3. The viewport is a tab stop with a group role. This is the WCAG 2.1.1
 *    repair the component exists for and it must ship in the HTML, because
 *    the runtime only ever REMOVES it (DECISIONS.md entry 16).
 * 4. The viewport is named, by reference to the shelf's own heading.
 * 5. The track carries `role="list"` and `data-blocks-shelf-track` — the
 *    role because the stylesheet removes the markers and Safari/VoiceOver
 *    drop list semantics from a marker-less list, taking the item count with
 *    them; the data attribute because it is what the focus reveal walks up
 *    to.
 *
 * In `mdx`, hand-written shelf markup is refused outright: only the component
 * runs the name and heading-level rules, and an MDX file has it available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty is
 *               a no-op.
 * @param file   What to call the file in the error (conventions §8).
 * @param format `md` checks the hand-written form; `mdx` refuses it.
 */
export function assertProductShelfMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = classedTags(source);

  if (format === "mdx") {
    const raw = tags.find((hit) =>
      hit.classes.some((cls) => cls === ROOT || cls.startsWith(`${ROOT}__`)),
    );

    if (raw) {
      throw new Error(
        [
          `A product shelf is written as raw markup in a component file (${file} line ${lineOf(source, raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that the shelf has a name or that its heading level is one you chose — those refusals only run inside the component.",
          'Use <ProductShelf heading="…"> … </ProductShelf> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/product-shelf.md.",
        ].join(" "),
      );
    }

    return;
  }

  const roots = tags.filter((hit) => hit.classes.includes(ROOT));
  if (roots.length === 0) return;

  for (const root of roots) {
    if (root.tag !== "blocks-product-shelf") {
      throw new Error(
        [
          `class="${ROOT}" sits on a <${root.tag}> rather than a <blocks-product-shelf> (${file} line ${lineOf(source, root.index)}).`,
          "The custom element IS the enhancement hook: connectedCallback is what survives a client-side router swapping the document body, so a <div> here gets no Home/End, no focus reveal, and no removal of the tab stop when the cards fit.",
          "See docs/components/product-shelf.md for the full copy block, and remember to import the behaviour once on the page.",
        ].join(" "),
      );
    }
  }

  const viewports = tags.filter((hit) => hit.classes.includes(VIEWPORT));

  for (const viewport of viewports) {
    const line = lineOf(source, viewport.index);

    if (!/\sdata-blocks-scroller\b/i.test(viewport.attrs)) {
      throw new Error(
        [
          `A product shelf's viewport has no data-blocks-scroller attribute (${file} line ${line}).`,
          "That attribute is the runtime's markup contract: it is how the behaviour finds the box to measure. Without it the shelf attaches to nothing and keeps its tab stop forever, silently, including on a shelf whose cards all fit.",
          `Write it as <div class="${VIEWPORT}" data-blocks-scroller role="group" tabindex="0" …>.`,
        ].join(" "),
      );
    }

    if (
      !/\stabindex\s*=\s*"0"/i.test(viewport.attrs) ||
      !/\srole\s*=\s*"group"/i.test(viewport.attrs)
    ) {
      throw new Error(
        [
          `A product shelf's viewport is not a named tab stop (${file} line ${line}).`,
          'It needs role="group" and tabindex="0" IN THE SERVED HTML. Most cards on a shelf are not links, so a shelf whose content can only be reached by dragging is a WCAG 2.1.1 failure — and the runtime only ever removes this stop, never adds it, so a reader whose script never arrives has to get it from the document.',
          `Write it as <div class="${VIEWPORT}" data-blocks-scroller role="group" tabindex="0" aria-labelledby="…" aria-describedby="…">.`,
        ].join(" "),
      );
    }

    if (!/\saria-labelledby\s*=\s*"[^"]+"/i.test(viewport.attrs)) {
      throw new Error(
        [
          `A product shelf's viewport has no aria-labelledby (${file} line ${line}).`,
          'A tab stop with no name announces "group" and stops there. Point it at the shelf\'s own heading rather than inventing hidden text — one piece of document text then names both, and they cannot drift apart.',
          '<h2 id="shelf-power">Power banks</h2> … aria-labelledby="shelf-power".',
        ].join(" "),
      );
    }

    if (!/\saria-describedby\s*=\s*"[^"]+"/i.test(viewport.attrs)) {
      throw new Error(
        [
          `A product shelf's viewport has no aria-describedby (${file} line ${line}).`,
          `A reader who lands on the shelf hears its name and nothing about how to move it — the audited gap in the component this one comes from. Point it at the hint: <span class="${HINT} blocks-visually-hidden" id="…" data-blocks-scroll-hint data-blocks-scroll-keys="Home and End jump to its ends.">Scrolls sideways. While it is focused, the arrow keys scroll it.</span>`,
        ].join(" "),
      );
    }
  }

  const tracks = tags.filter((hit) => hit.classes.includes(TRACK));

  for (const track of tracks) {
    const line = lineOf(source, track.index);

    if (!/\srole\s*=\s*"list"/i.test(track.attrs)) {
      throw new Error(
        [
          `A product shelf's track is missing role="list" (${file} line ${line}).`,
          "The stylesheet removes the list markers, and Safari with VoiceOver drops list semantics from a list that has none — so the item count a reader relies on to know how many products are on the shelf disappears with the bullets.",
          `Write it as <ul class="${TRACK}" role="list" data-blocks-shelf-track>.`,
        ].join(" "),
      );
    }

    if (!/\sdata-blocks-shelf-track\b/i.test(track.attrs)) {
      throw new Error(
        [
          `A product shelf's track has no data-blocks-shelf-track attribute (${file} line ${line}).`,
          "It is what the focus reveal walks up to when a card's link takes focus — the correction for Chromium revealing an inline-axis element only when it is ENTIRELY out of view, which a shelf with a fractional per-view never is.",
          `Write it as <ul class="${TRACK}" role="list" data-blocks-shelf-track>.`,
        ].join(" "),
      );
    }
  }
}

/**
 * The shelf's own disclosure sentence, when the author writes one rather
 * than taking the default.
 *
 * Blank is the one shape refused rather than rendered, and it is refused
 * here for the same reason the card refuses it: an empty disclosure is
 * exactly the failure the feature exists to prevent, so the group-level
 * route must not become the way around the card-level rule.
 */
export function assertShelfDisclosure(value: string): string {
  if (value.trim() === "") {
    fail("disclosure", [
      "the shelf sets disclosure to an empty string.",
      "A shelf-level disclosure is what its member cards point at when they set disclosedBy=\"shelf\", so an empty one leaves every affiliate link in the row disclosed by nothing.",
      'Pass the sentence you want, or pass `disclosure` (bare, or ={true}) to take the kit\'s wording.',
    ]);
  }

  return value;
}

/**
 * A shelf whose members point at a disclosure it does not have.
 *
 * ProductCard stamps `data-blocks-disclosed-by="shelf"` when an author sets
 * `disclosedBy="shelf"` on it, which is that card saying "the sentence for
 * this link is the one above the row". If the row prints none, every such
 * link is disclosed by nothing — so the shelf refuses rather than shipping
 * it, and the message names the two ways out.
 *
 * This is the half of that claim a build can see. The other half — a lone
 * card claiming shelf coverage with no shelf at all — is unverifiable from
 * anywhere, and ProductCard's guard says so where the claim is accepted.
 */
export function assertShelfCoverage(members: string, disclosure: string | null): void {
  if (disclosure !== null) return;
  if (!/data-blocks-disclosed-by="shelf"/.test(members)) return;

  fail("disclosure", [
    'a card in this shelf sets disclosedBy="shelf", but the shelf declares no disclosure.',
    "That card is pointing at a sentence this shelf does not print, which leaves a paid, placed, or gifted recommendation disclosed by nothing at all.",
    "Add `disclosure` to the shelf (bare for the kit's wording, or with your own sentence), or drop disclosedBy from the card so it prints its own.",
  ]);
}

/**
 * TWO DISCLOSURE SITES FOR ONE SHELF IS AMBIGUOUS, so it is refused.
 *
 * This is the defect the screenshot caught: a shelf declaring its own
 * disclosure while every member card also printed one. Six copies of the same
 * sentence is not six times the diligence — it is noise, and noise is what
 * stops a disclosure being read at all. It also made the row ragged, because
 * a card carrying three lines of disclosure starts its picture three lines
 * lower than one that does not.
 *
 * The check is deliberately about AMBIGUITY rather than about repetition. Once
 * a shelf prints a sentence covering the row, a card printing a second one
 * leaves a reader unable to tell which disclosure covers which link — and a
 * card whose relationship genuinely needs its OWN sentence is a card the
 * shelf's sentence does not cover, which means the shelf should not be
 * claiming to cover the row. Either way the fix is a real decision, not a
 * mute switch, which is why this fails the build rather than hiding one.
 */
export function assertShelfDisclosureIsSingular(members: string, disclosure: string | null): void {
  if (disclosure === null) return;

  /*
    Keyed on the PRINTED element, not on a disclosedBy="self" marker — the card
    stamps data-blocks-disclosed-by only for "shelf" and leaves the self case
    unmarked, so a marker-based check silently matched nothing and passed a
    deliberately broken page. Found by breaking one on purpose. What this
    guard is about is two disclosures being on screen, and the element being
    on screen is exactly what to look for.
  */
  const own = members.match(/data-blocks-part="product-card-disclosure"/g);
  if (own === null) return;

  fail("disclosure", [
    `this shelf prints its own disclosure, and ${own.length === 1 ? "a card in it prints" : `${String(own.length)} cards in it print`} another.`,
    "A reader meeting two disclosures around one row cannot tell which covers which link, and repeating one sentence per card is the noise that stops it being read — it also drops every disclosed card's picture below its neighbours'.",
    'Set disclosedBy="shelf" on the cards this shelf\'s sentence covers. If a card needs a different sentence — a gift among affiliate links — then the shelf does not cover the row: drop the shelf\'s `disclosure` and let each card carry its own.',
  ]);
}
