/*
  blocks — rehypeLightbox: the opt-in that lets a reader open a figure full
  screen, stamped at pipeline level.

  THE WHOLE COMPONENT IS ONE ATTRIBUTE AND ONE EMPTY ELEMENT, and that is the
  design rather than an economy (DECISIONS.md entry 14). `<Figure zoom>`
  stamps `data-zoom` on the figure and knows nothing else; the lightbox
  runtime finds the mark and builds the trigger, the dialog, and the zoom
  ladder at the moment behaviour exists to answer them. Serving a trigger to
  be wired up later is the exact shape conventions §1.2 forbids — a control
  whose name predates its behaviour — so this plugin serves no UI either. It
  writes the mark, and optionally the one empty `<blocks-lightbox>` element
  the runtime hangs off.

  THE REFUSAL IT CARRIES: NO ALT, NO ZOOM. The trigger's accessible name is
  the enlarge action plus the image's own description, so a decorative image
  would produce a button that announces an action with no object. The figure
  component refuses `zoom` with `decorative` at build time; the runtime
  refuses it again where there is no build. This is the third enforcement of
  the same rule, on the path where an author never typed either word.

  WHY THE REFUSAL IS ASYMMETRIC, and it is deliberate:

  - `figures: "marked"` (and a predicate) is a PER-IMAGE claim: somebody
    looked at this picture and said it is worth inspecting. Saying that about
    an image marked decorative is a contradiction the author wrote, so it
    fails the build with both halves quoted back.
  - `figures: "all"` is a POLICY, and a policy knows nothing about any
    particular image. A decorative figure is skipped in silence, because
    refusing a whole build over an image the policy was never asked about
    would make the policy unusable — and skipping loses nothing: the figure
    is the served content, complete on its own.
*/

import type { Element, Root } from "hast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";
import type { VFile } from "vfile";

import { refuse } from "./util/guard.ts";
import {
  element,
  getString,
  hasClass,
  hasProperty,
  removeProperty,
  setProperty,
} from "./util/hast.ts";

export type LightboxWheel = "zoom" | "scroll";
export type LightboxFit = "contain" | "width" | "height";

/** What the runtime element is configured with, mirroring the Astro skin's
    props one for one. Bounds are the runtime's own, so a value that passes
    here is never silently re-defaulted in the browser. */
export interface LightboxRuntimeOptions {
  wheel?: LightboxWheel;
  fit?: LightboxFit;
  step?: number;
  maxScale?: number;
  /** Overrides for the runtime's English strings; serialised onto the
      element as JSON, exactly as the Astro skin does. */
  strings?: Record<string, string>;
}

export interface RehypeLightboxOptions {
  /**
   * Which figures may be opened full screen.
   *
   * - `"marked"` (default) — figures whose image (or figure) carries the
   *   {@link RehypeLightboxOptions.marker} attribute, which is how an
   *   authoring layer expresses "this one". The mark is lifted onto the
   *   figure, where the runtime looks.
   * - `"all"` — every kit figure in the document.
   * - a predicate — anything else; return `true` to stamp.
   */
  figures?: "marked" | "all" | ((figure: Element, image: Element | null, file: VFile) => boolean);
  /** The attribute an authoring layer marks an image with. `"data-zoom"` by
      default, which is also the served attribute, so a hand-written figure
      that already carries it is simply already done. */
  marker?: string;
  /**
   * Append the one `<blocks-lightbox>` element the runtime hangs off, when
   * this document stamped at least one figure. On by default: a markdown page
   * has no component to render it, and a stamped figure with no runtime
   * element is a mark nothing reads.
   *
   * The element is inert markup — it renders nothing and does nothing until
   * `@blocks-md/core/behaviors/lightbox` is imported by the page, which stays
   * the consumer's job.
   */
  runtimeElement?: boolean;
  /** Attributes for that element. Validated with the same bounds as the
      component's build guards. */
  runtime?: LightboxRuntimeOptions;
}

const FIGURE = "blocks-figure";
const ZOOM = "data-zoom";

/** The figure's image, or null. In its own function so the result is read
    through a return value: a `let` assigned inside a visitor callback reads
    back as its initialiser under TypeScript's control-flow analysis. */
function firstImage(figure: Element): Element | null {
  let found: Element | null = null;
  visit(figure, "element", (node: Element) => {
    if (found === null && node.tagName === "img") found = node;
  });
  return found;
}

function assertRuntime(file: VFile, tree: Root, runtime: LightboxRuntimeOptions): void {
  const { wheel, fit, step, maxScale } = runtime;

  if (wheel !== undefined && wheel !== "zoom" && wheel !== "scroll") {
    refuse(file, tree, "blocks:lightbox:wheel", [
      `wheel=${JSON.stringify(wheel)} is not "zoom" or "scroll".`,
      'wheel must be "zoom" (a plain wheel over the picture zooms toward the pointer — the default) or "scroll" (a plain wheel stays native scrolling; only a pinch zooms).',
    ]);
  }

  if (fit !== undefined && fit !== "contain" && fit !== "width" && fit !== "height") {
    refuse(file, tree, "blocks:lightbox:fit", [
      `fit=${JSON.stringify(fit)} is not "contain", "width", or "height".`,
      "Whatever the mode, zooming out always still reaches the whole image — the floor is the contain scale.",
    ]);
  }

  if (
    step !== undefined &&
    (typeof step !== "number" || !Number.isFinite(step) || step < 1.01 || step > 8)
  ) {
    refuse(file, tree, "blocks:lightbox:step", [
      `step=${JSON.stringify(step)} is outside 1.01–8.`,
      "Below 1.01 the ladder never visibly moves (at or below 1 it never moves at all, or moves backwards); above 8 a single press is a teleport that loses the point being examined.",
      "The default, 1.5, is two presses to more than double.",
    ]);
  }

  if (
    maxScale !== undefined &&
    (typeof maxScale !== "number" || !Number.isFinite(maxScale) || maxScale <= 1 || maxScale > 32)
  ) {
    refuse(file, tree, "blocks:lightbox:max-scale", [
      `maxScale=${JSON.stringify(maxScale)} is not above 1 and at most 32.`,
      "At or below 1 the actual-size shortcut can never be honoured; above 32 there is nothing left to inspect but compression artifacts.",
      "The default is 4 (400%).",
    ]);
  }
}

/**
 * Stamps `data-zoom` on the figures a reader may open full screen.
 *
 * Idempotent: a figure that already carries the mark is left alone, and the
 * runtime element is appended only when the document does not have one.
 */
export const rehypeLightbox: Plugin<[RehypeLightboxOptions?], Root> = (options = {}) => {
  const select = options.figures ?? "marked";
  const marker = options.marker ?? ZOOM;
  const wantsRuntimeElement = options.runtimeElement ?? true;
  const runtime = options.runtime ?? {};

  return (tree: Root, file: VFile): void => {
    assertRuntime(file, tree, runtime);

    let stamped = 0;
    let hasRuntimeElement = false;

    const figures: Element[] = [];

    visit(tree, "element", (node: Element) => {
      if (node.tagName === "blocks-lightbox") hasRuntimeElement = true;
      if (node.tagName === "figure" && hasClass(node, FIGURE)) figures.push(node);
    });

    for (const figure of figures) {
      /* Already stamped: a second run, hand-written markup, or the marker
         and the served attribute being the same name (which they are by
         default, and which is why that case is a no-op rather than a
         conflict). */
      if (hasProperty(figure, ZOOM)) {
        stamped += 1;
        continue;
      }

      const media = firstImage(figure);

      const marked = hasProperty(figure, marker) || (media !== null && hasProperty(media, marker));

      const wanted =
        typeof select === "function"
          ? select(figure, media, file)
          : select === "all" || (select === "marked" && marked);

      if (!wanted) continue;

      /* The marker has done its job either way — it is authoring syntax, not
         served markup. */
      if (marker !== ZOOM) {
        removeProperty(figure, marker);
        if (media !== null) removeProperty(media, marker);
      } else if (media !== null) {
        removeProperty(media, marker);
      }

      const alt = media === null ? undefined : getString(media, "alt");
      const role = media === null ? undefined : getString(media, "role");
      const decorative = role === "presentation" || role === "none";
      const named = alt !== undefined && alt.trim() !== "" && !decorative;

      if (!named) {
        if (select === "all") continue;

        refuse(file, figure, "blocks:lightbox:no-alt-no-zoom", [
          media === null
            ? "This figure was marked zoomable but contains no image."
            : `This figure was marked zoomable but its image (src: ${getString(media, "src") ?? "(no src)"}) is ${decorative ? "marked decorative" : "missing alt text"}.`,
          "The enlarge button's whole accessible name is the action plus the image's own description, so on an image with nothing to say it would announce an action with no object.",
          "Write real alt text if the image is worth enlarging, or drop the zoom mark if it is not.",
        ]);
      }

      setProperty(figure, ZOOM, "");
      stamped += 1;
    }

    if (!wantsRuntimeElement || stamped === 0 || hasRuntimeElement) return;

    tree.children.push(
      element("blocks-lightbox", {
        "data-blocks-part": "lightbox",
        /* Defaults are omitted rather than restated — an attribute that
           repeats the default is one more attribute that can rot (the house
           rule the before-after and lightbox skins both follow). */
        wheel: runtime.wheel !== undefined && runtime.wheel !== "zoom" ? runtime.wheel : undefined,
        fit: runtime.fit !== undefined && runtime.fit !== "contain" ? runtime.fit : undefined,
        step: runtime.step !== undefined ? String(runtime.step) : undefined,
        "max-scale": runtime.maxScale !== undefined ? String(runtime.maxScale) : undefined,
        strings:
          runtime.strings !== undefined && Object.keys(runtime.strings).length > 0
            ? JSON.stringify(runtime.strings)
            : undefined,
      }),
    );
  };
};
