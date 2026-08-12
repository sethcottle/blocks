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

/* --------------------------------------------------------------------------
   MARKDOWN SIDE — the hand-written path

   For pipelines where authors write the comparison markup by hand because
   no component is available to them (the copy block in
   docs/components/before-after.md). Call
   assertBeforeAfterMarkup(entry.body, file) from the content loader or page
   template; it throws with a corrective message on the first violation and
   is a no-op on a body with no comparison, so it is safe to run over a
   whole collection.

   EVERY RULE ABOVE HAS A SPELLING IN THE MARKUP, which is why this scan can
   be as strict as the props path: the two images are two <img> tags with
   their own alt and dimensions, the shape check is arithmetic over those
   dimensions, the slider's name is a real <label for>, and the served state
   — range and control row `hidden` — is the progressive-enhancement
   invariant written down as an attribute (conventions §1.2: a slider that
   does nothing must not be offered). A hand-written comparison that lost
   the `hidden` attributes ships a dead control to every reader whose script
   never arrives, and that failure is invisible in the browser the author
   tested in.

   Read attribute by attribute rather than parsed — the same trade every
   markup guard in the kit makes.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a post that documents this very markup
 * does not fail on its own example. Content is replaced with blank lines
 * rather than deleted so reported line numbers still point at the real
 * line.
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

/**
 * One attribute off one opening tag, in all three HTML quoting forms —
 * double, single, and unquoted, which the spec permits. Returns null when
 * the attribute is absent, "" when it is present and empty.
 */
function attr(tag: string, name: string): string | null {
  const found = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, "i").exec(
    tag,
  );
  return found ? (found[1] ?? found[2] ?? found[3] ?? "") : null;
}

/** A boolean attribute's presence. The leading-whitespace requirement keeps
    `data-hidden` from answering for `hidden`. */
function hasFlag(tag: string, name: string): boolean {
  return new RegExp(`\\s${name}(?=[\\s/>=])`, "i").test(tag);
}

/** The class attribute split into exact tokens — never a substring match. */
function classesOf(tag: string): string[] {
  return (attr(tag, "class") ?? "").split(/\s+/).filter(Boolean);
}

/**
 * Reads a content body and refuses, on the hand-written path, the mistakes
 * the component refuses on the props path.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty
 *               is a no-op, so this can run over a whole collection.
 * @param file   A display path for the message — the file the author should
 *               open, e.g. `src/content/posts/${entry.id}.md` (conventions
 *               §8: a guard message names the file and prints the fix).
 * @param format `md` checks the hand-written markup; `mdx` refuses it and
 *               points at <BeforeAfter>.
 */
export function assertBeforeAfterMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${String(lineOf(source, index))}`;

  const roots = [...source.matchAll(/<blocks-before-after\b[^>]*>/g)];

  if (format === "mdx") {
    const raw = roots[0];
    if (raw) {
      throw new Error(
        [
          `A comparison is written as raw markup in a component file (${where(raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that both states kept their alt text and their dimensions, that the two pictures share a shape, or that the slider is named — those refusals only run inside the component.",
          'Use <BeforeAfter label="..." before={{ ... }} after={{ ... }} /> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/before-after.md.",
        ].join(" "),
      );
    }
    return;
  }

  for (const opener of roots) {
    const at = where(opener.index);
    const from = opener.index + opener[0].length;
    const close = source.indexOf("</blocks-before-after", from);
    const inner = source.slice(from, close === -1 ? source.length : close);

    const refuse: (...lines: string[]) => never = (...lines) => {
      throw new Error([`${at} (before/after):`, ...lines].join(" "));
    };

    /* The root's class is what the whole stylesheet is scoped to, and it
       carries the doubled-attribute `[hidden]` restatement that keeps the
       served control hidden through the teardown frame (conventions §1.3).
       A root without it renders an unstyled stack with a live slider in
       it. */
    if (!classesOf(opener[0]).includes("blocks-before-after")) {
      refuse(
        'the root has no class="blocks-before-after".',
        "Every rule in before-after.css is scoped to that class, including the [hidden] restatement that keeps the served slider out of the layout and the accessibility tree until the runtime attaches.",
        'Write <blocks-before-after class="blocks-before-after" data-blocks-part="before-after" style="--blocks-ba-t: 0.5;">, and copy the whole block from docs/components/before-after.md rather than trimming an existing one.',
      );
    }

    /* Two states, one each. */
    const images = [...inner.matchAll(/<img\b[^>]*>/g)].filter((hit) =>
      classesOf(hit[0]).includes("blocks-before-after__img"),
    );
    const stateOf = (tag: string): "before" | "after" | null =>
      classesOf(tag).includes("blocks-before-after__img--before")
        ? "before"
        : classesOf(tag).includes("blocks-before-after__img--after")
          ? "after"
          : null;

    if (
      images.length !== 2 ||
      stateOf(images[0]?.[0] ?? "") === null ||
      stateOf(images[1]?.[0] ?? "") === null
    ) {
      refuse(
        `this comparison has ${String(images.length)} state image${images.length === 1 ? "" : "s"} carrying blocks-before-after__img--before / --after.`,
        "A comparison is exactly two pictures under one divider: the modifier classes are what tell the stylesheet which side each is clipped from, so a missing one leaves an image uncut and the divider comparing a picture with itself.",
        'Write both, as <img class="blocks-before-after__img blocks-before-after__img--before" …> and the --after twin.',
      );
    }

    const measured: { state: string; width: number; height: number; src: string }[] = [];

    for (const hit of images) {
      const tag = hit[0];
      const state = stateOf(tag) ?? "state";
      const src = attr(tag, "src") ?? "(no src)";
      const spot = where(hit.index);

      const refuseImage: (...lines: string[]) => never = (...lines) => {
        throw new Error([`${spot} (before/after ${state}: ${src}):`, ...lines].join(" "));
      };

      const alt = attr(tag, "alt");
      if (alt === null || alt.trim() === "") {
        refuseImage(
          `this ${state} image has no alt text, and unlike a plain figure there is no decorative escape here.`,
          "A sighted reader gets two states out of this component, so a screen reader user has to get two descriptions: the overlaid image is clipped by paint, not removed, and it is announced with its own alt text.",
          `Add alt="..." describing what the ${state} state shows in this context, not what the file is.`,
        );
      }

      const box: number[] = [];
      for (const name of ["width", "height"] as const) {
        const raw = attr(tag, name);
        if (raw === null) {
          refuseImage(
            `this ${state} image has no ${name} attribute, so it cannot reserve its box and the page will reflow when it decodes — and the comparison's stage is sized by these very attributes.`,
            `Add ${name}="..." with the real intrinsic pixel size of the file.`,
          );
        }
        const value = Number(raw);
        if (!Number.isInteger(value) || value <= 0) {
          refuseImage(`${name}="${raw}" is not a positive whole number of pixels.`);
        }
        box.push(value);
      }

      measured.push({ state, width: box[0] ?? 0, height: box[1] ?? 0, src });
    }

    /* The worst failure available to this component, and the one that is
       invisible in review: two pictures of different shapes stacked in one
       box and cut by one divider read as a REAL DIFFERENCE between the two
       states. One percent of tolerance, because a pair exported at
       1600x1000 and 2400x1501 is the same crop and a rounded pixel. */
    const first = measured[0];
    const second = measured[1];
    if (first && second) {
      const a = first.width / first.height;
      const b = second.width / second.height;
      if (Math.abs(a - b) / Math.max(a, b) > 0.01) {
        refuse(
          `these two images are ${String(first.width)}x${String(first.height)} and ${String(second.width)}x${String(second.height)}, which is ${a.toFixed(3)}:1 against ${b.toFixed(3)}:1.`,
          "They are stacked in one box and cut by a single divider, so a difference in shape is drawn as though it were a difference between the two states being compared.",
          "Export the pair at the same aspect ratio, or crop them to it.",
        );
      }
    }

    /* The control. A real <input type="range"> is the whole design — the
       keyboard, the touch target and the screen-reader semantics are the
       platform's — so the checks are about it being real, named, and
       SERVED HIDDEN until something can drive it. */
    const range = [...inner.matchAll(/<input\b[^>]*>/g)].find(
      (hit) => (attr(hit[0], "type") ?? "").toLowerCase() === "range",
    );

    if (!range) {
      refuse(
        'this comparison has no <input type="range">.',
        "The range input IS the control: keyboard operation, the touch target, the value semantics and the screen-reader announcement all come from the platform, and a div with a drag handler reproduces none of them.",
        'Copy the whole block from docs/components/before-after.md, including <input class="blocks-before-after__range" type="range" min="0" max="100" step="1" … hidden>.',
      );
    }

    const rangeTag = range[0];
    const rangeId = attr(rangeTag, "id");
    if (rangeId === null || rangeId.trim() === "") {
      refuse(
        "the range input has no id, so no <label> can point at it.",
        'Give it a document-unique id and point the label at it with for="…".',
      );
    }

    if (!hasFlag(rangeTag, "hidden")) {
      refuse(
        "the range input is served without the `hidden` attribute.",
        "With no script the slider does nothing: it is served hidden (out of layout and out of the accessibility tree) and revealed only after the runtime attaches, because a control that is offered and does not work is worse than one that was never offered (conventions §1.2).",
        "Add `hidden` to the input and to the control row that holds its label.",
      );
    }

    for (const name of ["min", "max"] as const) {
      const want = name === "min" ? "0" : "100";
      if ((attr(rangeTag, name) ?? "").trim() !== want) {
        refuse(
          `the range input's ${name} is not "${want}".`,
          "The value is a percentage of the after state revealed, and the runtime, the readout, and the --blocks-ba-t custom property all read it as one: a different range silently rescales the divider.",
          `Write min="0" max="100" step="1".`,
        );
      }
    }

    const value = Number(attr(rangeTag, "value") ?? "");
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      refuse(
        `the range input's value ("${attr(rangeTag, "value") ?? ""}") is outside 0 to 100.`,
        "It is the percentage of the after state revealed at load: 0 shows only the before state, 100 only the after state, 50 splits the picture.",
      );
    }

    if ((attr(rangeTag, "aria-valuetext") ?? "").trim() === "") {
      refuse(
        "the range input has no aria-valuetext.",
        'Without it a screen reader announces a bare number — "50" — which says nothing about which state is showing. The component renders it server-side so the first announcement is correct before any script runs.',
        'Add aria-valuetext="50% After, 50% Before" (matching the served value) and keep it in step from your own script if you move the divider.',
      );
    }

    /* The name. A real <label for>, so the control is named by document
       text rather than an aria-label (conventions §5). */
    const label = [...inner.matchAll(/<label\b[^>]*>/g)].find(
      (hit) => (attr(hit[0], "for") ?? "") === rangeId,
    );

    if (!label) {
      refuse(
        `nothing in this comparison is a <label for="${rangeId}">, so the slider has no accessible name.`,
        "A screen reader announces an unnamed slider, and there is nothing on screen saying what moving it does.",
        `Add <label class="blocks-before-after__label" for="${rangeId}">Reveal the redesigned view</label> — say what moving the divider does, not what the control is.`,
      );
    }

    const afterLabel = inner.slice(label.index + label[0].length);
    const cut = afterLabel.indexOf("<");
    if (afterLabel.slice(0, cut === -1 ? 0 : cut).trim() === "") {
      refuse(
        `the <label for="${rangeId}"> is empty, so the slider is announced as an unnamed control.`,
        'Write what moving the divider does, not what the control is: "Reveal the redesigned view" rather than "Comparison".',
      );
    }

    const control = [...inner.matchAll(/<[a-zA-Z][a-zA-Z0-9-]*\b[^>]*>/g)].find((hit) =>
      classesOf(hit[0]).includes("blocks-before-after__control"),
    );

    if (control && !hasFlag(control[0], "hidden")) {
      refuse(
        "the control row is served without the `hidden` attribute.",
        "It holds the label and the readout for a slider that does not exist until the runtime attaches, so with no script it prints a label for nothing.",
        "Add `hidden` to the control row; the runtime lifts it once its listeners are wired.",
      );
    }
  }
}
