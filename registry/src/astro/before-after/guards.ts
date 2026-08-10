/*
  The rules a before/after comparison has to satisfy, ported from the source
  system's image-guards/media-guards into the kit's guard shape: accessibility
  invariants are BUILD ERRORS with corrective messages, not lint warnings
  (conventions §8), because every one of these mistakes renders a page that
  looks completely fine in a diff and in review.

  THE DEFECTS THIS COMPONENT CAN HAVE ARE MOSTLY RELATIONSHIPS, which is why
  these checks live beside it rather than in a generic image validator: two
  images that do not share a shape cannot be compared under one divider no
  matter how correct each is on its own, and a slider whose label is an empty
  string is an unnamed control however valid the markup around it.

  Deliberately self-contained (no imports), so the copied skin owns every
  line of its own enforcement, and framework-free: the same functions serve
  the Astro component, a plain object from any CMS, or a test.
*/

/** One comparison state as the component receives it. */
export interface ComparisonImageData {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
  label?: string;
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
 * The slider's label is a required prop, so the type system already refuses
 * an omission. This catches the two shapes a type cannot: an empty string,
 * and a template that interpolated a value which turned out to be undefined.
 * Both render a control with no accessible name — the exact failure this
 * component exists to avoid, and one that looks completely fine in a diff.
 */
export function assertText(component: string, prop: string, value: unknown): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(component, `${prop}=""`, [
      `${prop} is required and cannot be blank: it is the control's accessible name, so without it a screen reader announces an unnamed slider.`,
      'Write what moving the divider does, not what the control is. "Reveal the redesigned view" rather than "Comparison".',
    ]);
  }
}

/**
 * One state's image: intrinsic dimensions and alt text, with NO decorative
 * escape hatch.
 *
 * Dimensions, because without them the browser cannot reserve the box and
 * the page reflows when the image decodes — and because the ready-state
 * layout superimposes both images in one grid cell sized by those very
 * attributes. Checked at runtime although the type requires them: width={0}
 * type-checks, and a zero that never got replaced is the single most likely
 * way this ends up wrong.
 *
 * Alt, unconditionally: a sighted reader gets two states out of this
 * component, so a screen reader user has to get two descriptions. Clipping
 * is paint — the overlaid image stays in the accessibility tree and is
 * announced — which is why neither state may opt out as decorative.
 */
export function assertComparisonImage(
  component: string,
  state: "before" | "after",
  image: ComparisonImageData,
): void {
  const src = typeof image.src === "string" && image.src.trim() !== "" ? image.src : null;
  if (src === null) {
    fail(component, `${state}.src=""`, [
      `${state}.src is required and cannot be blank.`,
      "It is one of the two states being compared; without it the divider has nothing on one side.",
    ]);
  }

  for (const [name, value] of [
    ["width", image.width],
    ["height", image.height],
  ] as const) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      fail(component, `${state}: ${src}`, [
        `${state}.${name} is ${String(value)}, which cannot reserve the image's box, so the page will reflow when it decodes — and the comparison's stage is sized by these very attributes.`,
        "Pass the real intrinsic pixel dimensions of the file.",
      ]);
    }
  }

  if (typeof image.alt !== "string" || image.alt.trim() === "") {
    fail(component, `${state}: ${src}`, [
      `${state}.alt is required and cannot be empty — and unlike a plain figure, there is no decorative escape here.`,
      "A sighted reader gets two states out of this component, so a screen reader user has to get two descriptions: the overlaid image is clipped by paint, not removed, and it is announced with its own alt text.",
      `Describe what the ${state} state shows in this context, not what the file is.`,
    ]);
  }
}

/**
 * Two images that are going to be laid on top of each other and cut by one
 * divider.
 *
 * The stage superimposes both images in one grid cell, so the cell is as
 * tall as the taller one and the shorter one is a different size inside it.
 * The divider then cuts across two pictures that do not line up — which
 * does not read as a broken layout, it reads as a REAL DIFFERENCE BETWEEN
 * THE TWO STATES. That is the worst failure mode available to this
 * component: invisible in review, and it makes the page lie about the thing
 * it is documenting.
 *
 * One percent of tolerance, because a pair exported at 1600×1000 and
 * 2400×1501 is the same crop and a rounded pixel, and refusing that would
 * only teach authors to edit numbers until the check passes.
 */
export function assertShapesMatch(
  component: string,
  first: ComparisonImageData,
  second: ComparisonImageData,
): void {
  const a = first.width / first.height;
  const b = second.width / second.height;
  const drift = Math.abs(a - b) / Math.max(a, b);

  if (drift > 0.01) {
    fail(component, `${first.src} against ${second.src}`, [
      `these two images are ${first.width}x${first.height} and ${second.width}x${second.height}, which is ${a.toFixed(3)}:1 against ${b.toFixed(3)}:1.`,
      "They are stacked in one box and cut by a single divider, so a difference in shape is drawn as though it were a difference between the two states being compared.",
      "Export the pair at the same aspect ratio, or crop them to it.",
    ]);
  }
}

/** Where the divider starts. 0 to 100, because that is the range the
    control occupies and the share of the after state it reveals. */
export function assertStart(component: string, start: number): void {
  if (typeof start !== "number" || !Number.isFinite(start) || start < 0 || start > 100) {
    fail(component, `start={${String(start)}}`, [
      "start is outside 0 to 100, which is the range the divider can occupy.",
      "It is the percentage of the after state revealed at load: 0 shows only the before state, 100 only the after state, 50 splits the picture.",
    ]);
  }
}

/** The divider's travel axis. Anything not exactly "vertical" or
    "horizontal" is a typo that would silently render horizontal. */
export function assertOrientation(component: string, orientation: unknown): void {
  if (orientation !== undefined && orientation !== "horizontal" && orientation !== "vertical") {
    fail(component, `orientation=${JSON.stringify(orientation)}`, [
      'orientation must be "horizontal" (the default) or "vertical".',
      "Anything else would silently fall back to a left/right divider while reading as if it had done something.",
    ]);
  }
}
