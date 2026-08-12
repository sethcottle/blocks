/*
  The rules a table of contents has to satisfy, in the kit's guard shape:
  accessibility invariants are BUILD ERRORS with corrective messages, not lint
  warnings (conventions §8), because every one of these mistakes renders a page
  that looks completely fine in a diff and in review.

  THE DEFECTS THIS COMPONENT CAN HAVE ARE DATA DEFECTS. The headings arrive as
  plain `{ slug, text, depth }` records — usually straight from a markdown
  pipeline, sometimes hand-written, occasionally assembled by a CMS query — and
  the two ways that goes wrong are both silent:

    a blank slug        renders href="#", which scrolls to the top of the page
                        and reads as a broken link rather than an absent one.
                        github-slugger returns "" for a heading whose text is
                        entirely punctuation, so this is a real shape, not a
                        hypothetical one.
    a duplicated slug   renders two rows pointing at one heading. The second is
                        unreachable, and the scrollspy marks the first one for
                        both — a contents list that lies about where the reader
                        is.

  TWO PASSES, NOT ONE, and which pass a rule belongs to is a real distinction.
  assertHeadings() runs over everything handed in and checks only the SHAPE
  every record needs to be usable at all (it is a record; its depth is a
  heading level, because depth is what the range filters on). assertSections()
  runs after the depth range has chosen the rows and checks what a ROW owes:
  text, a slug that points somewhere, a slug nobody else in the list claims. A
  heading the component will never render cannot break a page, so it must not
  break a build — an `#### 🎉` in the markdown of a page rendering h2s only is
  the author's business, not this component's.

  There is one defect these functions CANNOT see, and the doc says so: whether
  the ids in the rendered page actually match the slugs passed here. A build
  guard sees the data; only the running page sees the document. The runtime
  covers that half with a console note naming the missing id.

  Deliberately self-contained (no imports), so the copied skin owns every line
  of its own enforcement, and framework-free: the same functions serve the
  Astro component, a plain object from any CMS, or a test.
*/

/**
 * One heading, as the component receives it.
 *
 * DELIBERATELY NOT Astro's `MarkdownHeading`. The shape is identical, so
 * `headings={headings}` from an Astro markdown render still type-checks
 * structurally — but the type is the kit's, so the component is usable from a
 * CMS query, a hand-written array, or any other pipeline.
 */
export interface TableOfContentsHeading {
  /** The heading element's id, verbatim — not a URL fragment, no leading "#". */
  slug: string;
  /** The heading's text, which becomes the row's link text. */
  text: string;
  /** 1 for an h1, 2 for an h2, and so on. */
  depth: number;
}

/** A heading with the headings nested under it. Built by {@link buildTree}. */
export interface TableOfContentsNode extends TableOfContentsHeading {
  children: TableOfContentsNode[];
}

/** The layout. See docs/components/table-of-contents.md. */
export type TableOfContentsVariant = "rail" | "disclosure";

/** Which breakpoint the rail pins at, or "never" for a list that stays in
    flow. Breakpoints cannot be custom properties (conventions §2), so the
    public API is this closed set plus the copyable media block in the
    stylesheet. */
export type TableOfContentsPin = "64rem" | "76rem" | "never";

/** How the label is rendered: a paragraph, or a heading of `headingLevel`. */
export type TableOfContentsLabelAs = "p" | "heading";

const VARIANTS: readonly TableOfContentsVariant[] = ["rail", "disclosure"];
const PINS: readonly TableOfContentsPin[] = ["64rem", "76rem", "never"];
const HISTORY: readonly string[] = ["push", "hash", "none"];

/* Frames a build failure so it names the component and prints the fix. One
   line joined with spaces: Astro collapses newlines when reporting a prerender
   failure, so a multi-line message arrives as a run-on either way. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * The visible label, which is also the navigation landmark's accessible name.
 *
 * The type system already refuses an omission (the prop has a default). This
 * catches the two shapes a type cannot: an empty string, and a template that
 * interpolated a value which turned out to be undefined. Both render a
 * landmark a screen reader announces as an unnamed "navigation" — on a page
 * that usually has two or three of them.
 */
export function assertLabel(component: string, label: unknown): void {
  if (typeof label !== "string" || label.trim() === "") {
    fail(component, 'label=""', [
      "label is required and cannot be blank: it is the visible label AND the navigation landmark's accessible name, so without it the reader hears an unnamed navigation region.",
      'Name what the list contains — "On this page", "Sections", "Contents".',
    ]);
  }
}

/**
 * The label element, and the one combination that would be a silent no-op.
 *
 * `headingLevel` only means something when the label IS a heading. Passing it
 * with the default paragraph label reads as if it had chosen an outline level
 * and does nothing at all, which is exactly the class of mistake this file
 * exists to make loud.
 */
export function assertLabelElement(
  component: string,
  labelAs: unknown,
  headingLevel: number | undefined,
): void {
  if (labelAs !== "p" && labelAs !== "heading") {
    fail(component, `labelAs=${JSON.stringify(labelAs)}`, [
      'labelAs must be "p" (the default) or "heading".',
      'Use "heading" when readers should be able to find the contents list with heading navigation; it renders an <h2>-<h6> the kit styles to match the paragraph form (an unlayered heading rule on your own site wins over that — the component doc prints the one-rule opt-out).',
    ]);
  }

  if (headingLevel === undefined) return;

  if (labelAs !== "heading") {
    fail(component, `headingLevel={${String(headingLevel)}}`, [
      'headingLevel only applies to labelAs="heading", so as written it would do nothing.',
      'Add labelAs="heading", or drop headingLevel.',
    ]);
  }

  if (!Number.isInteger(headingLevel) || headingLevel < 2 || headingLevel > 6) {
    fail(component, `headingLevel={${String(headingLevel)}}`, [
      "headingLevel must be a whole number from 2 to 6.",
      "It has to sit one level below the page's own <h1> and above (or level with) the sections it lists, or the contents list captures the sections under it in the document outline.",
    ]);
  }
}

/** The layout variant is a closed set. Anything else is a typo that would
    otherwise silently render as the default while reading as if it had chosen
    a layout. */
export function assertVariant(component: string, variant: unknown): void {
  if (!VARIANTS.some((known) => known === variant)) {
    fail(component, `variant=${JSON.stringify(variant)}`, [
      'variant must be "rail" (the default: in flow, pinned beside the reading column when there is room) or "disclosure" (a sticky "On this page" bar that opens into a capped panel).',
    ]);
  }
}

/**
 * The pin breakpoint, and the combination that has no meaning.
 *
 * The disclosure variant does not pin — it is sticky, which is a different
 * answer to the same question — so a `pin` beside it is a setting the reader
 * will never see honoured. The two variants are alternatives rather than
 * layers, and the doc explains why the component refuses to render both at
 * once: one DOM instance is the whole design.
 */
export function assertPin(component: string, pin: unknown, variant: unknown): void {
  if (!PINS.some((known) => known === pin)) {
    fail(component, `pin=${JSON.stringify(pin)}`, [
      'pin must be "76rem" (the default), "64rem", or "never".',
      "A breakpoint cannot be a custom property, so those two literals are the API; for any other width, copy the media block in table-of-contents.css — it is your source — and change the literal there.",
    ]);
  }

  if (variant === "disclosure" && pin !== "never") {
    fail(component, `variant="disclosure" pin=${JSON.stringify(pin)}`, [
      "the disclosure variant is sticky, not pinned, so pin would never be honoured.",
      'Drop pin (or set pin="never"), or use variant="rail" for the pinned rail.',
    ]);
  }
}

/** How a chosen section is written into session history. Closed set for the
    same reason as the others: an unrecognized value would silently fall back
    to pushState while reading as if it had chosen hash navigation. */
export function assertHistory(component: string, history: unknown): void {
  if (!HISTORY.some((known) => known === history)) {
    fail(component, `history=${JSON.stringify(history)}`, [
      'history must be "push" (the default: history.pushState, which keeps the URL copyable and Back working, and fires NO hashchange event), "hash" (the platform\'s own fragment navigation, which does fire hashchange), or "none" (no history write at all).',
    ]);
  }
}

/**
 * A prop that only the disclosure variant can honour.
 *
 * `open` decides whether the compact panel is served expanded. On the rail
 * variant there is no panel to expand, so the prop would read as a decision
 * and be one.
 */
export function assertDisclosureOnly(
  component: string,
  prop: string,
  used: boolean,
  variant: unknown,
): void {
  if (used && variant !== "disclosure") {
    fail(component, `${prop} with variant=${JSON.stringify(variant)}`, [
      `${prop} only applies to variant="disclosure", so as written it would do nothing.`,
      `Add variant="disclosure", or drop ${prop}.`,
    ]);
  }
}

/**
 * The depth range, which is the component's editorial decision expressed as
 * numbers: which levels of the document are steps in the argument, and which
 * are detail inside one.
 */
export function assertDepthRange(component: string, minDepth: number, maxDepth: number): void {
  for (const [name, value] of [
    ["minDepth", minDepth],
    ["maxDepth", maxDepth],
  ] as const) {
    if (!Number.isInteger(value) || value < 1 || value > 6) {
      fail(component, `${name}={${String(value)}}`, [
        `${name} must be a whole number from 1 to 6 — the heading levels HTML has.`,
      ]);
    }
  }

  if (minDepth > maxDepth) {
    fail(component, `minDepth={${minDepth}} maxDepth={${maxDepth}}`, [
      "minDepth is deeper than maxDepth, so the range selects nothing and the component would render nothing at all.",
      "minDepth is the shallowest level to list; maxDepth is the deepest.",
    ]);
  }
}

/** The floor below which a contents list is furniture rather than an
    orientation aid. */
export function assertMinimum(component: string, minimum: number): void {
  if (!Number.isInteger(minimum) || minimum < 1) {
    fail(component, `minimum={${String(minimum)}}`, [
      "minimum is the number of sections required before the list is worth showing, so it has to be a whole number of 1 or more.",
      "The default is 3: a contents list over two entries is furniture.",
    ]);
  }
}

/**
 * The SHAPE of the heading data, over every record handed in.
 *
 * Shape only, and the split from {@link assertSections} is the point rather
 * than tidiness. `depth` is what the depth range filters on, so it has to be a
 * usable number on every record before anything can be selected — but the
 * rules about what a ROW needs (text to be a name, a slug to point at
 * something, a slug nobody else claims) can only fairly be asked of headings
 * that become rows. Review found the earlier single pass failing builds over
 * headings the component would never render: a `#### 🎉` anywhere in a page's
 * markdown slugs to "" and refused to build under the default `maxDepth={2}`,
 * with a message describing a broken row that does not exist. A guard that
 * fails on markup it is not responsible for teaches authors to route around
 * guards.
 */
export function assertHeadings(component: string, headings: unknown): void {
  if (!Array.isArray(headings)) {
    fail(component, `headings=${JSON.stringify(headings)}`, [
      "headings must be an array of { slug, text, depth } records.",
      "In Astro, that is the `headings` value from a markdown render — its MarkdownHeading shape matches exactly.",
    ]);
  }

  for (const [index, heading] of (headings as unknown[]).entries()) {
    const at = `headings[${index}]`;

    if (heading === null || typeof heading !== "object") {
      fail(component, at, [
        "every entry must be a { slug, text, depth } record.",
        `This one is ${JSON.stringify(heading)}.`,
      ]);
    }

    const { depth } = heading as Partial<TableOfContentsHeading>;

    if (typeof depth !== "number" || !Number.isInteger(depth) || depth < 1 || depth > 6) {
      fail(component, at, [
        `depth must be a whole number from 1 to 6 — the heading levels HTML has; this one is ${JSON.stringify(depth)}.`,
        "Every entry needs one, listed or not: depth is what the minDepth/maxDepth range selects on.",
      ]);
    }
  }
}

/**
 * The headings that actually become rows, after the depth range has chosen
 * them ({@link selectSections}).
 *
 * Every check here refuses something that renders as a plausible-looking list
 * with a broken row in it. The slug rules are the load-bearing ones: a blank
 * slug is a link to nowhere, whitespace or a "#" means a fragment was passed
 * where an id was wanted, and a duplicate means two rows racing for one
 * heading — which is also why duplicates are counted over the SELECTED set:
 * two headings that share a slug but never appear together in the list cannot
 * race for anything.
 */
export function assertSections(component: string, sections: TableOfContentsHeading[]): void {
  const seen = new Set<string>();

  for (const [index, heading] of sections.entries()) {
    const at = `the listed heading at position ${index + 1}`;
    const { slug, text } = heading;

    if (typeof text !== "string" || text.trim() === "") {
      fail(component, at, [
        "text is required and cannot be blank: it is the row's link text, and a link with no text has no accessible name.",
      ]);
    }

    if (typeof slug !== "string" || slug.trim() === "") {
      fail(component, `${at} ("${text}")`, [
        'slug is empty, which would render href="#" — a link that scrolls to the top of the page and reads as broken rather than absent.',
        "A slugger returns an empty string for a heading whose text is entirely punctuation or emoji: give the heading some words, or give the element an explicit id and pass that id as the slug.",
      ]);
    }

    if (slug.startsWith("#") || /\s/.test(slug)) {
      fail(component, `${at} (slug="${slug}")`, [
        "slug is the heading element's id, verbatim — not a URL fragment.",
        'Drop the leading "#" and any whitespace; the component builds the href itself.',
      ]);
    }

    if (seen.has(slug)) {
      fail(component, `${at} (slug="${slug}")`, [
        "two listed headings claim the same slug, so the second row would point at the first heading: it is unreachable, and the scrollspy marks one row for both sections.",
        "Ids have to be unique in a document — most markdown pipelines dedupe for you (overview, overview-1); a hand-written list has to do it itself.",
      ]);
    }
    seen.add(slug);
  }
}

/**
 * The headings that belong in the list, in document order.
 *
 * Filtering rather than failing on out-of-range depths is the whole point of
 * the range: an h3 under an h2 is detail inside an argument, and the default
 * range (2 to 2) says so. Shape has already been validated by
 * {@link assertHeadings}; what survives the range is what
 * {@link assertSections} then holds to the rules a rendered row owes.
 */
export function selectSections(
  headings: TableOfContentsHeading[],
  minDepth: number,
  maxDepth: number,
): TableOfContentsHeading[] {
  return headings.filter((heading) => heading.depth >= minDepth && heading.depth <= maxDepth);
}

/**
 * The selected headings as a tree, so deeper levels render as real nested
 * lists rather than as a flat list with indentation (the indentation is
 * invisible to a screen reader; the nesting is not — WCAG 1.3.1).
 *
 * A level that skips (an h2 followed by an h4, with no h3 between) nests one
 * level, which is what the document meant: the h4 is inside the h2's section
 * whatever number it wears. A first entry deeper than the ones after it — a
 * range starting at 3 where the page opens with an h3 — simply starts the tree
 * at that depth.
 */
export function buildTree(sections: TableOfContentsHeading[]): TableOfContentsNode[] {
  const roots: TableOfContentsNode[] = [];
  const stack: TableOfContentsNode[] = [];

  for (const section of sections) {
    const node: TableOfContentsNode = { ...section, children: [] };

    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      if (top !== undefined && top.depth < node.depth) break;
      stack.pop();
    }

    const parent = stack[stack.length - 1];
    if (parent === undefined) roots.push(node);
    else parent.children.push(node);

    stack.push(node);
  }

  return roots;
}
