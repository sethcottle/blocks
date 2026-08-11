/*
  blocks — breadcrumbs: the rules and the text, in one place.

  Two things live here because both are contracts the component cannot keep
  on its own:

    THE STRINGS (conventions §6). The landmark's name and the separator mark
    are the only text this component invents; everything else is the author's
    own crumb labels. Both are overridable with English defaults, merged
    through one helper so an explicit `undefined` cannot clobber a default.

    THE GUARDS (conventions §8). Accessibility invariants are build errors
    with corrective messages, not lint warnings. A breadcrumb has exactly two
    ways to fail silently — a crumb with no text (a link with no accessible
    name) and a crumb with no href (an <a> that is not a link at all) — and
    both of them look completely fine in a browser until somebody arrives
    without sight or without a mouse. The source component guarded neither;
    the kit refuses to build them.

  The id sequencer is here for the same reason it is in the figure's and the
  gallery's guards: the landmark is named by visually hidden document text
  referenced with aria-labelledby (DECISIONS entry 7's house rule), that
  reference needs an id, and a counter keeps built HTML byte-stable between
  builds where a randomUUID would make every build a full-site diff.
*/

/* --------------------------------------------------------------------------
   STRINGS
   -------------------------------------------------------------------------- */

/** Every string this component writes itself. English defaults; all overridable. */
export interface BreadcrumbsStrings {
  /**
   * The navigation landmark's accessible name, rendered as visually hidden
   * document text — NOT an aria-label (conventions §5). A page usually has
   * several `<nav>`s, and "Breadcrumb" is how a screen-reader user picks
   * this one out of the landmark list.
   */
  label: string;
  /**
   * The mark between crumbs. A real element, `aria-hidden`, never generated
   * content: `::before` text is announced by some screen readers and dropped
   * by others, and "Index slash Projects slash Hangar" is not an improvement
   * on "Index, Projects, Hangar". As markup the behaviour is the same
   * everywhere.
   */
  separator: string;
}

export const defaultBreadcrumbsStrings: BreadcrumbsStrings = {
  label: "Breadcrumb",
  separator: "/",
};

/*
  The one legal way to merge string layers (DECISIONS entry 11). A plain
  spread would let an explicit `{ label: undefined }` — which
  Partial<BreadcrumbsStrings> permits, and which conditional object building
  produces naturally — clobber a default and serve a landmark named after
  nothing. Only present string values on known keys override; later layers
  win.
*/
export function mergeBreadcrumbsStrings(
  ...layers: Array<Partial<BreadcrumbsStrings> | null | undefined>
): BreadcrumbsStrings {
  const merged: BreadcrumbsStrings = { ...defaultBreadcrumbsStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultBreadcrumbsStrings) bag[key] = value;
    }
  }
  return merged;
}

/* --------------------------------------------------------------------------
   GUARDS
   -------------------------------------------------------------------------- */

/** One level of the trail: somewhere you can actually go. */
export interface Crumb {
  /** The link text. Visible, and therefore also the accessible name. */
  label: string;
  /** Where it goes. */
  href: string;
}

/** Frames a build failure so it names the component and the offending part. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block: Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. This reads
     the same in a terminal and in the browser overlay. */
  throw new Error([`<Breadcrumbs> (${subject}):`, ...lines].join(" "));
}

/**
 * The whole trail, checked at the file that set it.
 *
 * Required props already stop an omission; every check below is aimed at the
 * shapes an omission cannot reach — a value wired to an empty string, which
 * type-checks and renders an element with nothing in it.
 *
 * @param trail   The ancestors, outermost first.
 * @param current The page you are on, rendered as text.
 * @param strings The merged string layer, so a blanked override fails here
 *                rather than shipping an unnamed landmark.
 */
export function assertBreadcrumbs(
  trail: Crumb[],
  current: string,
  strings: BreadcrumbsStrings,
): void {
  if (typeof current !== "string" || current.trim() === "") {
    fail("current", [
      "current is required and cannot be empty.",
      'It is the crumb carrying aria-current="page", so an empty one leaves the trail ending in an announced-but-nameless item.',
      "Pass the page's own title.",
    ]);
  }

  if (!Array.isArray(trail) || trail.length === 0) {
    fail(`current: ${current}`, [
      "trail is empty, so the landmark would contain only the page the reader is already on.",
      "A breadcrumb with nowhere to go is a landmark that costs a screen-reader user a stop and returns nothing.",
      "Pass the ancestors — e.g. trail={[{ label: 'Index', href: '/' }, { label: 'Projects', href: '/projects/' }]} — or render no breadcrumb at all on top-level pages.",
    ]);
  }

  trail.forEach((crumb, index) => {
    const position = `crumb ${index + 1} of ${trail.length}`;

    if (typeof crumb?.label !== "string" || crumb.label.trim() === "") {
      fail(position, [
        "label is required and cannot be empty.",
        "The link text IS the accessible name (WCAG 2.4.4, 4.1.2): an empty crumb is a link a screen reader can only announce as its URL, and a mouse target with nothing in it to click.",
        "Give the level a name.",
      ]);
    }

    if (typeof crumb?.href !== "string" || crumb.href.trim() === "") {
      fail(`${position} — ${crumb?.label ?? "(unnamed)"}`, [
        "href is required and cannot be empty.",
        "An <a> with no href is not a link: it is not focusable, not keyboard-operable, and not exposed as a link at all — it just looks like one.",
        "Give it a destination, or drop the level from the trail.",
      ]);
    }
  });

  if (strings.label.trim() === "") {
    fail(`current: ${current}`, [
      "strings.label is empty, so the navigation landmark has no accessible name.",
      'A page has several <nav>s and the landmark list is how a screen-reader user tells them apart; an unnamed one announces as a bare "navigation".',
      'Give it a name in the reader\'s language — the English default is "Breadcrumb".',
    ]);
  }

  if (strings.separator.trim() === "") {
    fail(`current: ${current}`, [
      "strings.separator is empty, so nothing divides the crumbs on screen.",
      "The mark is aria-hidden and exists for sighted readers only — without it the trail runs together as one string of words.",
      'Set a different mark if "/" is wrong for this language, but not an empty one.',
    ]);
  }
}

/*
  A deterministic per-build id sequence for the label span's aria-labelledby
  wiring (the same shape as nextFigureId/nextGalleryId): ids only have to be
  unique per document, and a counter keeps built HTML byte-stable between
  builds.
*/
let breadcrumbsId = 0;

export function nextBreadcrumbsId(): string {
  breadcrumbsId += 1;
  return `blocks-breadcrumbs-${breadcrumbsId}`;
}
