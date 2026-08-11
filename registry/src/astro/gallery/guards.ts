/*
  The rules a gallery has to satisfy, in the kit's guard shape:
  accessibility invariants and injection safety are BUILD ERRORS with
  corrective messages, not lint warnings (conventions §8).

  THE TWO KEEPERS from the source audit, both enforced here:

  - PARSE AND RE-EMIT on every style-bound prop. `ratio` and `aspect` end
    up inside a style attribute, and a custom property is substituted into
    a declaration as raw tokens, so an unvalidated string is a genuine CSS
    injection point and not a theoretical one. Nothing an author passes
    reaches the style attribute; only what these parsers rebuild does.
  - The conditional-wrapper inputs are validated so the semantics the
    component promises (figure with a caption, named group with a label,
    plain div otherwise) cannot be reached with a blank string that renders
    an unnamed group or an empty figcaption.

  Deliberately self-contained (no imports), so the copied skin owns every
  line of its own enforcement, and framework-free: the same functions serve
  the Astro component, a plain object from any CMS, or a test.
*/

export type GallerySizeValue = "column" | "wide" | "bleed";

/** Frames a build failure so it names the component and prints the fix.
    One line joined with spaces: Astro collapses newlines when reporting a
    prerender failure, so a multi-line message arrives as a run-on either
    way. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * Turns `"2 1"` into `["minmax(0, 2fr)", "minmax(0, 1fr)"]`.
 *
 * Every value is parsed as a number and re-emitted, so the string that
 * reaches the style attribute is built here rather than passed through.
 * minmax(0, Nfr) rather than Nfr: an fr track has an automatic minimum,
 * so a single image wider than its share blows the track out and the grid
 * stops matching its declared ratio — the explicit zero minimum is what
 * makes 2:1 actually mean 2:1.
 *
 * Returned as an array rather than a joined string because the skin needs
 * the TRACK COUNT as well as the track list: the count class it emits
 * (`blocks-gallery--N`) is what scopes the span-clamp and narrow-step
 * rules, and those must apply to ratio grids exactly as they do to equal
 * ones — an unclamped span in a ratio grid invents implicit tracks and
 * breaks every row.
 */
export function parseRatioTracks(component: string, ratio: string): string[] {
  const parts = ratio
    .trim()
    .split(/[\s/,:]+/)
    .filter(Boolean);

  if (parts.length < 2) {
    fail(component, `ratio="${ratio}"`, [
      'ratio needs at least two tracks, written as plain weights: "2 1" is two thirds then one third, "1 2 1" is a wide middle.',
    ]);
  }

  return parts.map((part) => {
    const weight = Number(part);
    if (!Number.isFinite(weight) || weight <= 0) {
      fail(component, `ratio="${ratio}"`, [
        `it contains "${part}", which is not a positive number.`,
        'Write plain weights, as in "2 1".',
      ]);
    }
    return `minmax(0, ${String(weight)}fr)`;
  });
}

/** The joined form of parseRatioTracks, for callers that only need the
    track-list string. */
export function parseRatio(component: string, ratio: string): string {
  return parseRatioTracks(component, ratio).join(" ");
}

/** Same contract for `aspect`: `"4 / 3"`, `"16/9"`, or a bare `"1"`. */
export function parseAspect(component: string, aspect: string): string {
  const parts = aspect
    .trim()
    .split(/[\s/:]+/)
    .filter(Boolean)
    .map(Number);

  const usable =
    (parts.length === 1 || parts.length === 2) &&
    parts.every((value) => Number.isFinite(value) && value > 0);

  if (!usable) {
    fail(component, `aspect="${aspect}"`, [
      'aspect is not a ratio. Write "4 / 3", "16 / 9", or "1".',
    ]);
  }

  return parts.join(" / ");
}

/** Equal-track count. Anything else silently renders the two-column
    default while reading as if it had done something. */
export function assertCols(component: string, cols: unknown): void {
  if (cols !== undefined && cols !== 2 && cols !== 3 && cols !== 4) {
    fail(component, `cols={${JSON.stringify(cols)}}`, [
      "cols must be 2, 3, or 4 (four children at cols={2} is the 2×2).",
      "For unequal tracks use ratio instead.",
    ]);
  }
}

/** The width tier. Same typo shape as cols. */
export function assertGallerySize(component: string, size: unknown): void {
  if (size !== undefined && size !== "column" && size !== "wide" && size !== "bleed") {
    fail(component, `size=${JSON.stringify(size)}`, [
      `size=${JSON.stringify(size)} is not "column", "wide", or "bleed".`,
      "Anything else silently renders at the wide default while reading as if it had done something.",
    ]);
  }
}

/**
 * The conditional-wrapper inputs.
 *
 * A blank caption would render a <figure> whose <figcaption> has nothing
 * to say; a blank label would render role="group" with an empty accessible
 * name — a landmark-adjacent announcement of the word "group" and nothing
 * else, which is precisely the failure the conditional wrapper exists to
 * refuse. Passing both is redundant rather than harmful, but the caption
 * already names the group for everyone, so the label would be a second,
 * possibly divergent name; it is refused so the two can never disagree.
 */
export function assertWrapper(
  component: string,
  caption: string | undefined,
  label: string | undefined,
): void {
  if (caption !== undefined && caption.trim() === "") {
    fail(component, 'caption=""', [
      "caption is empty. A <figure> is only honest when there is a figcaption with something to say in it.",
      "Write the caption, or drop the prop to render a plain wrapper.",
    ]);
  }

  if (label !== undefined && label.trim() === "") {
    fail(component, 'label=""', [
      'label is empty. It becomes the accessible name of a role="group", and an unnamed group announces "group" and nothing else, which is noise.',
      "Write the name, or drop the prop to render a plain wrapper.",
    ]);
  }

  if (caption && label) {
    fail(component, "caption + label", [
      "caption and label were both set.",
      "The caption already names the group — for everyone, as visible document text — so a second name via label could only agree with it (redundant) or disagree with it (worse).",
      "Keep the caption; drop the label.",
    ]);
  }
}

/*
  A deterministic per-build id sequence for the label span's
  aria-labelledby wiring (same shape as the figure's nextFigureId): ids
  only have to be unique per document, and a counter keeps built HTML
  byte-stable between builds where a randomUUID would make every build a
  full-site diff.
*/
let galleryId = 0;

export function nextGalleryId(): string {
  galleryId += 1;
  return `blocks-gallery-${galleryId}`;
}
