/*
  The rules a lightbox configuration has to satisfy, in the kit's guard
  shape: invariants are BUILD ERRORS with corrective messages, not lint
  warnings (conventions §8).

  This component renders nothing, so its guards are about the options that
  configure the runtime rather than about markup. Each one refuses a value
  that would ship a control that lies or a ladder that cannot be climbed —
  and each bound here is mirrored FORGIVINGLY in the runtime
  (@blocks-md/core/behaviors/lightbox), where a hand-written attribute
  outside it gets the default plus a console note: a guard-passing page
  must never produce a control that misbehaves, and a hand-written page
  must never produce one that throws.

  The image-level rules a lightbox depends on — alt required or explicitly
  decorative, zoom+decorative refused, intrinsic dimensions required (they
  are what lets the zoom readout say "100%" and mean it) — live with the
  figure component's guards, where the image is. The runtime's own
  enhancement pass re-enforces the one that matters without a build: no
  alt, no trigger.

  Deliberately self-contained (no imports), so the copied skin owns every
  line of its own enforcement.
*/

export type LightboxWheelValue = "zoom" | "scroll";
export type LightboxFitValue = "contain" | "width" | "height";

/** Frames a build failure so it names the component and prints the fix.
    One line joined with spaces: Astro collapses newlines when reporting a
    prerender failure, so a multi-line message arrives as a run-on either
    way. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/** What a plain (unmodified) wheel over the picture does. Anything not
    exactly one of the two would silently render the zoom default while
    reading as if it had done something. */
export function assertWheel(component: string, wheel: unknown): void {
  if (wheel !== undefined && wheel !== "zoom" && wheel !== "scroll") {
    fail(component, `wheel=${JSON.stringify(wheel)}`, [
      'wheel must be "zoom" (a plain wheel over the picture zooms toward the pointer — the default) or "scroll" (a plain wheel stays native scrolling; only a pinch zooms).',
    ]);
  }
}

/** What the Fit button, the 0 key, and the opening state target. */
export function assertFit(component: string, fit: unknown): void {
  if (fit !== undefined && fit !== "contain" && fit !== "width" && fit !== "height") {
    fail(component, `fit=${JSON.stringify(fit)}`, [
      'fit must be "contain" (the whole image on screen — the default), "width" (fill the stage\'s width; pan vertically), or "height" (fill its height; pan sideways).',
      "Whatever the mode, zooming out always still reaches the whole image — the floor is the contain scale.",
    ]);
  }
}

/**
 * The multiplier per zoom press. Two failure shapes, both refused:
 *
 * - below 1.01, the ladder cannot climb — 1 or less is a control that
 *   does nothing on every press (or inverts its own name), and a value
 *   between 1 and 1.01 is a ladder that VISIBLY never moves: dozens of
 *   presses per doubling. The floor is exactly the runtime's STEP_MIN,
 *   so a guard-passing page can never be silently re-defaulted by the
 *   forgiving runtime mirror (the two bounds must stay identical);
 * - above 8, one press more than octuples the picture, which is not a
 *   step but a teleport: the reader loses the point they were examining,
 *   and the in-between levels become unreachable from the buttons.
 */
export function assertStep(component: string, step: unknown): void {
  if (step === undefined) return;
  if (typeof step !== "number" || !Number.isFinite(step) || step < 1.01 || step > 8) {
    fail(component, `step={${JSON.stringify(step)}}`, [
      "step must be a number from 1.01 to 8 — the multiplier applied per zoom press.",
      "Below 1.01 the ladder never visibly moves (at or below 1 it never moves at all, or moves backwards); above 8 a single press is a teleport that loses the point being examined.",
      "The default, 1.5, is two presses to more than double: about the rate at which a reader can still tell what moved.",
    ]);
  }
}

/**
 * The zoom ceiling, in multiples of the file's own pixels. Must exceed 1
 * (a ceiling at or below actual size makes the "1" key and the actual-size
 * ladder rung unreachable) and stay within 32 (past that a screenshot is
 * enlarged into its own compression, and the pan distances become absurd).
 */
export function assertMaxScale(component: string, maxScale: unknown): void {
  if (maxScale === undefined) return;
  if (
    typeof maxScale !== "number" ||
    !Number.isFinite(maxScale) ||
    maxScale <= 1 ||
    maxScale > 32
  ) {
    fail(component, `maxScale={${JSON.stringify(maxScale)}}`, [
      "maxScale must be a number above 1 and at most 32 — the zoom ceiling in multiples of the file's intrinsic pixels.",
      "At or below 1 the actual-size shortcut can never be honoured; above 32 there is nothing left to inspect but compression artifacts.",
      "The default is 4 (400%).",
    ]);
  }
}
