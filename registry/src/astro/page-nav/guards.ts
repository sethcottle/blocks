/*
  blocks — page-nav: the rules and the text, in one place.

  THE STRINGS (conventions §6). "Previous" and "Next" are the only words this
  component writes itself, and they are the audit's one finding on the
  source: the landmark's name was a required prop while the direction words
  were baked-in English, so a translated site got a translated landmark
  holding two English signposts. Both directions are overridable here, with
  English defaults, merged through one helper so an explicit `undefined`
  cannot clobber a default.

  Note what these strings are NOT: hidden text bolted onto an arrow glyph.
  The direction word is visible document text inside the link, so the
  accessible name is "Previous, LittleLink" — one name, one channel, spoken
  and seen. There are no arrow characters here for a screen reader to guess
  at (some announce "‹", some say nothing, and none of them say "previous").

  THE GUARDS (conventions §8). The source guarded nothing; the kit refuses
  the three shapes that look fine on screen and fail without sight or
  without a mouse — a target with no title (a link named by its URL), a
  target with no href (an <a> that is not a link at all), and a landmark
  with no name (a stop in the landmark list that says only "navigation").

  The absent-when-empty rule is NOT a guard, deliberately: previous and next
  both being null is the correct state at the ends of a set, and the
  component renders nothing at all rather than an empty landmark. A build
  error there would make the first and last page of every collection
  unbuildable.

  The id sequencer exists because the landmark is named by visually hidden
  document text referenced with aria-labelledby (DECISIONS entry 7's house
  rule); a counter keeps built HTML byte-stable between builds.
*/

/* --------------------------------------------------------------------------
   STRINGS
   -------------------------------------------------------------------------- */

/** Every string this component writes itself. English defaults; all overridable. */
export interface PageNavStrings {
  /** The word above the previous target's title. Visible text, inside the link. */
  previous: string;
  /** The word above the next target's title. Visible text, inside the link. */
  next: string;
}

export const defaultPageNavStrings: PageNavStrings = {
  previous: "Previous",
  next: "Next",
};

/*
  The one legal way to merge string layers (DECISIONS entry 11). A plain
  spread would let an explicit `{ next: undefined }` — which
  Partial<PageNavStrings> permits, and which conditional object building
  produces naturally — clobber a default and render a link whose accessible
  name is the title with no direction in front of it.
*/
export function mergePageNavStrings(
  ...layers: Array<Partial<PageNavStrings> | null | undefined>
): PageNavStrings {
  const merged: PageNavStrings = { ...defaultPageNavStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultPageNavStrings) bag[key] = value;
    }
  }
  return merged;
}

/* --------------------------------------------------------------------------
   GUARDS
   -------------------------------------------------------------------------- */

/** One end of the pair: somewhere in the same set you can actually go. */
export interface PageNavTarget {
  /** Where it goes. */
  href: string;
  /** What it is called. Visible, and the second half of the accessible name. */
  title: string;
}

/** Frames a build failure so it names the component and the offending part. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces: Astro collapses newlines when
     it reports a prerender failure, so a multi-line message arrives as a
     run-on either way. This reads the same in a terminal and in the browser
     overlay. */
  throw new Error([`<PageNav> (${subject}):`, ...lines].join(" "));
}

/**
 * One end of the pair, checked at the file that set it.
 *
 * `null`/`undefined` is legal and means "no target this way" — that is the
 * absent-when-empty contract, not an error. Everything below is aimed at a
 * target that EXISTS and lost a part: the shapes a required-prop type cannot
 * catch, because an empty string type-checks.
 */
function assertTarget(
  direction: "previous" | "next",
  target: PageNavTarget | null | undefined,
): void {
  if (target === null || target === undefined) return;

  if (typeof target.title !== "string" || target.title.trim() === "") {
    fail(direction, [
      "title is required on a target and cannot be empty.",
      'The title is half the accessible name — "Previous, LittleLink" — so an empty one leaves a link announced as its own URL, which is the least useful name a link can have (WCAG 2.4.4).',
      "Pass the destination's own title, or pass null for this direction if there is nothing there.",
    ]);
  }

  if (typeof target.href !== "string" || target.href.trim() === "") {
    fail(`${direction} — ${target.title}`, [
      "href is required on a target and cannot be empty.",
      "An <a> with no href is not a link: it is not focusable, not keyboard-operable, and not exposed as a link at all — it just looks like one.",
      "Give it a destination, or pass null for this direction.",
    ]);
  }
}

/**
 * The pair and the landmark's name.
 *
 * @param previous The target one way, or null at the start of a set.
 * @param next     The target the other way, or null at the end.
 * @param label    The landmark's accessible name, e.g. "Case studies".
 */
export function assertPageNav(
  previous: PageNavTarget | null | undefined,
  next: PageNavTarget | null | undefined,
  label: string,
  strings: PageNavStrings,
): void {
  assertTarget("previous", previous);
  assertTarget("next", next);

  /* Only owed when something renders. A page at the end of a one-item set
     passes an empty label and renders no landmark, and failing that build
     would be failing on markup that does not exist. */
  const hasPrevious = previous !== null && previous !== undefined;
  const hasNext = next !== null && next !== undefined;
  if (!hasPrevious && !hasNext) return;

  if (typeof label !== "string" || label.trim() === "") {
    fail("label", [
      "label is required and cannot be empty.",
      'It names the navigation landmark, which is how a screen-reader user tells this pair from the site nav and the breadcrumb in the landmark list; unnamed, it announces as a bare "navigation".',
      'Say which set these are the ends of: label="Case studies", label="Posts".',
    ]);
  }

  for (const direction of ["previous", "next"] as const) {
    if (strings[direction].trim() !== "") continue;

    fail(direction, [
      `strings.${direction} is empty, so the link loses its direction word.`,
      "The direction is real text inside the link rather than an arrow glyph precisely so that it is spoken and seen; blank it and the name is a bare title with no indication of which way it goes.",
      `Translate it instead — the English default is "${defaultPageNavStrings[direction]}".`,
    ]);
  }
}

/*
  A deterministic per-build id sequence for the label span's aria-labelledby
  wiring (the same shape as nextFigureId/nextGalleryId): ids only have to be
  unique per document, and a counter keeps built HTML byte-stable between
  builds.
*/
let pageNavId = 0;

export function nextPageNavId(): string {
  pageNavId += 1;
  return `blocks-page-nav-${pageNavId}`;
}
