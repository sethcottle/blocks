/*
  The rules a carousel has to satisfy, ported from the source system's
  media-guards/image-guards into the kit's guard shape: accessibility
  invariants are BUILD ERRORS with corrective messages, not lint warnings
  (conventions §8), because every one of these mistakes renders a page that
  looks completely fine in a diff and in review.

  THE DEFECTS THIS COMPONENT CAN HAVE ARE MOSTLY SET-LEVEL, which is why
  these checks live beside it rather than in a generic image validator: a
  carousel of one slide is a figure with a picker bolted to it, a start
  index past the end silently shows the wrong image, and a thumbnail
  supplied without its own intrinsic size moves every thumbnail after it in
  a strip that is already scrolling. None of those is expressible in a
  function that sees one image.

  Deliberately self-contained (no imports), so the copied skin owns every
  line of its own enforcement, and framework-free: the same functions serve
  the Astro component, a plain object from any CMS, or a test.
*/

/** One slide as the component receives it. */
export interface CarouselSlideData {
  src: string;
  /** Required, and required to say something. This is the large image. */
  alt: string;
  /** Intrinsic pixel width of `src`. Not a display size. */
  width: number;
  /** Intrinsic pixel height of `src`. Not a display size. */
  height: number;
  /** Shown under the large image, and read out when this slide is chosen. */
  caption?: string;
  /** The slide's name in the picker. Defaults to `caption`, then to `alt`. */
  label?: string;
  /** A smaller file for the thumbnail strip. */
  thumb?: string;
  /** Intrinsic pixel width of `thumb`. Required whenever `thumb` is set. */
  thumbWidth?: number;
  /** Intrinsic pixel height of `thumb`. Required whenever `thumb` is set. */
  thumbHeight?: number;
}

/** Frames a build failure so it names the component and prints the fix.
    One line joined with spaces: Astro collapses newlines when reporting a
    prerender failure, so a multi-line message arrives as a run-on either
    way. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * A required piece of text that has to say something.
 *
 * The set's label is a required prop, so the type system already refuses an
 * omission. This catches the two shapes a type cannot: an empty string, and
 * a template that interpolated a value which turned out to be undefined.
 * Both render a group with no accessible name — a screen reader announces
 * "group" and nothing else — and both look completely fine in a diff.
 */
export function assertText(component: string, prop: string, value: unknown): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(component, `${prop}=""`, [
      `${prop} is required and cannot be blank: it is the set's accessible name, so without it a screen reader announces an unnamed group.`,
      'Name the set, not the widget. "Screens from the onboarding flow" rather than "Carousel".',
    ]);
  }
}

/** The layout variant is a closed set. Anything else is a typo that would
    otherwise silently render as the default while reading as if it had
    done something. */
export function assertVariant(component: string, variant: unknown): void {
  if (
    variant !== undefined &&
    variant !== "thumbnails" &&
    variant !== "dots" &&
    variant !== "filmstrip"
  ) {
    fail(component, `variant=${JSON.stringify(variant)}`, [
      'variant must be "thumbnails" (the default), "dots", or "filmstrip".',
      "An unrecognized value would silently fall back to the thumbnail strip while reading as if it had chosen a layout.",
    ]);
  }
}

/**
 * A set that is genuinely a set.
 *
 * One slide is a figure: the picker would be a single tab that cannot be
 * moved off, and the previous and next buttons would both be permanently
 * unavailable. Zero slides renders a labelled group containing nothing.
 */
export function assertSetSize(component: string, label: string, count: number): void {
  if (count < 2) {
    fail(component, `${count} slide${count === 1 ? "" : "s"}`, [
      count === 0
        ? `"${label}" was given no slides at all, so it would render a named group containing nothing.`
        : `"${label}" was given a single slide, and a picker over one image is a picker with nowhere to go: its one tab cannot be moved off, and both step buttons are permanently unavailable.`,
      "Pass at least two slides, or use a plain figure for a single image.",
    ]);
  }
}

/**
 * The starting index, one based, because an author writing `start={3}`
 * means the third image and an off-by-one here is silent.
 */
export function assertStartIndex(component: string, start: number, count: number): void {
  if (!Number.isInteger(start) || start < 1 || start > count) {
    fail(component, `start={${String(start)}}`, [
      `start counts from 1 and this set has ${count} images, so it has to be a whole number from 1 to ${count}.`,
    ]);
  }
}

/**
 * One slide's large image: intrinsic dimensions and alt text, with NO
 * decorative escape hatch.
 *
 * Dimensions, because without them the browser cannot reserve the box and
 * the page reflows when the image decodes — checked at runtime although the
 * type requires them, because width={0} type-checks and a zero that never
 * got replaced is the single most likely way this ends up wrong.
 *
 * Alt, unconditionally: the slide is announced when it is chosen (the live
 * region falls back to it when there is no caption), it names the panel a
 * keyboard reader lands on, and a picker over images a screen reader user
 * cannot tell apart is not a picker.
 */
export function assertSlideImage(component: string, slide: CarouselSlideData): void {
  const src = typeof slide.src === "string" && slide.src.trim() !== "" ? slide.src : null;
  if (src === null) {
    fail(component, 'slide src=""', [
      "every slide needs a src: it is the image being shown.",
    ]);
  }

  for (const [name, value] of [
    ["width", slide.width],
    ["height", slide.height],
  ] as const) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      fail(component, src, [
        `${name} is ${String(value)}, which cannot reserve the image's box, so the page will reflow when it decodes.`,
        "Pass the real intrinsic pixel dimensions of the file.",
      ]);
    }
  }

  if (typeof slide.alt !== "string" || slide.alt.trim() === "") {
    fail(component, src, [
      "alt is required and cannot be empty — and there is no decorative escape here.",
      "The alt is what a screen reader hears when this slide is chosen (when it has no caption), and it is the description a keyboard reader lands on when they Tab from the picker to the image.",
      "Describe what this slide shows in this context, not what the file is.",
    ]);
  }
}

/**
 * The optional name fields, WHEN SUPPLIED, have to say something.
 *
 * `label` and `caption` are optional — absence is fine, the picker name
 * falls through label → caption → alt. But a PRESENT blank is the shape a
 * template interpolation failure produces (`label: someVar` where someVar
 * evaluated to ""), and it would flow into a tab's or a dot's hidden-text
 * name: an unnamed tab, or a dot named "Image 3 of 9: " — the same defect
 * assertText refuses for the set's label, and it looks just as fine in a
 * diff. The skin's trim-truthy fallthrough is the second seal; the build
 * refuses the blank outright so the author finds the broken interpolation
 * rather than the reader finding the nameless control.
 */
export function assertSlideName(component: string, slide: CarouselSlideData): void {
  for (const [name, value, fallthrough] of [
    ["label", slide.label, "caption, then alt"],
    ["caption", slide.caption, "alt"],
  ] as const) {
    if (value !== undefined && (typeof value !== "string" || value.trim() === "")) {
      fail(component, slide.src, [
        `${name} was supplied but is blank — almost always a template that interpolated a value which turned out to be empty.`,
        `Give ${name} its text, or omit it so the slide's name falls through to ${fallthrough}.`,
      ]);
    }
  }
}

/**
 * A thumbnail file, when one is supplied, carries its own intrinsic size.
 *
 * The strip reserves each thumbnail's box before anything loads, exactly as
 * the body does, and it does it inside a horizontal scroller whose scroll
 * width is the sum of those boxes. A thumbnail with the wrong dimensions
 * therefore does not merely shift itself, it moves every thumbnail after it
 * and changes what the scrollbar claims.
 */
export function assertThumb(component: string, slide: CarouselSlideData): void {
  if (slide.thumb === undefined) {
    if (slide.thumbWidth !== undefined || slide.thumbHeight !== undefined) {
      fail(component, slide.src, [
        "thumbWidth or thumbHeight was set without a thumb.",
        "Drop them, or supply the smaller file they describe.",
      ]);
    }
    return;
  }

  for (const [name, value] of [
    ["thumbWidth", slide.thumbWidth],
    ["thumbHeight", slide.thumbHeight],
  ] as const) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      fail(component, slide.thumb, [
        `a thumb was supplied without a valid ${name}, so its box cannot be reserved and every thumbnail after it in the strip moves when it decodes.`,
        "Pass the real intrinsic pixel dimensions of the thumbnail file.",
      ]);
    }
  }
}

/**
 * The thumbnail shape, parsed and re-emitted rather than passed through.
 *
 * The value lands in a `style` attribute as a custom property, and a custom
 * property is substituted into a declaration as raw tokens — which makes an
 * unvalidated one a real CSS injection point rather than a theoretical one.
 * Parsing to numbers and re-emitting the joined ratio is what closes it.
 */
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
      "aspect is not a ratio.",
      'Write "4 / 3", "16 / 9", or "1".',
    ]);
  }

  return parts.join(" / ");
}
