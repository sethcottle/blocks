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

/* --------------------------------------------------------------------------
   MARKDOWN SIDE — the hand-written path

   For pipelines where authors write the gallery markup by hand because no
   component is available to them (the copy block in
   docs/components/gallery.md). Call assertGalleryMarkup(entry.body, file)
   from the content loader or page template; it throws with a corrective
   message on the first violation and is a no-op on a body with no gallery,
   so it is safe to run over a whole collection.

   WHAT IT CHECKS is the wrapper — which is this component's whole semantic
   core: a <figure> is only honest with a <figcaption> in it, a
   role="group" is only honest with a name, and the two are refused together
   because a second name can only agree with the caption (redundant) or
   disagree with it (worse). That is assertWrapper's rule set, restated for
   markup that never passes through assertWrapper.

   It also checks the modifier vocabulary, because on this path the
   modifiers ARE the props: the track count, the width tier and the crop are
   class names, and a typo in one is silent — `blocks-gallery--5` or
   `crop-4-3` matches no rule in gallery.css, so the grid renders at its
   default while the markup reads as though it had asked for something.

   WHAT IT DOES NOT CHECK is the members. A gallery's members are figures,
   and the figure component ships assertFigureMarkup for exactly that job —
   alt text, intrinsic dimensions, the loading attribute. Run both over the
   same body; duplicating figure's rules here would give the kit two copies
   to drift apart.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a post that documents this very markup
 * does not fail on its own example. Content is replaced with blank lines
 * rather than deleted so reported line numbers still point at the real
 * line. Indented code blocks are not stripped: catching them properly means
 * tracking list context, and gallery markup indented four spaces is far
 * more likely a real block that got over-indented than a code sample.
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

/** The class attribute split into exact tokens. Membership is exact token
    equality — never a substring or word-boundary match, so a consumer's
    `blocks-gallery-note` is somebody else's class rather than a miscounted
    part. */
function classesOf(tag: string): string[] {
  return (attr(tag, "class") ?? "").split(/\s+/).filter(Boolean);
}

/**
 * The source of one element, from its opening tag to its matching close.
 *
 * Depth-counted rather than "up to the next `</figure>`", because a
 * gallery's members are figures too: the naive read would end the wrapper
 * at the first member's closing tag and then report that the caption is
 * missing from markup that has one.
 */
function subtree(source: string, openerIndex: number, tag: string): string {
  const open = new RegExp(`<${tag}\\b`, "gi");
  const close = new RegExp(`</${tag}\\s*>`, "gi");
  open.lastIndex = openerIndex + 1;
  close.lastIndex = openerIndex + 1;

  let depth = 1;
  let nextOpen = open.exec(source);
  let nextClose = close.exec(source);

  while (nextClose) {
    if (nextOpen && nextOpen.index < nextClose.index) {
      depth += 1;
      nextOpen = open.exec(source);
      continue;
    }

    depth -= 1;
    if (depth === 0) return source.slice(openerIndex, nextClose.index + nextClose[0].length);
    nextClose = close.exec(source);
  }

  /* Unclosed: the rest of the body is the generous reading, and every check
     below then reports what is genuinely missing rather than inventing a
     second failure out of the missing close tag. */
  return source.slice(openerIndex);
}

/** Whether some element in the document carries this id AND has text in it.
    A name pointing at nothing is worse than no name: the group announces as
    unnamed while the markup reads as though it had been named. */
function namedById(source: string, id: string): boolean {
  const opener = new RegExp(`<[^>]*\\bid\\s*=\\s*(?:"${id}"|'${id}'|${id})(?=[\\s/>])[^>]*>`).exec(
    source,
  );
  if (!opener) return false;

  const after = source.slice(opener.index + opener[0].length);
  const cut = after.indexOf("<");
  return after.slice(0, cut === -1 ? 0 : cut).trim() !== "";
}

/** The modifier vocabulary the stylesheet actually implements. A value
    outside it renders the default while reading as though it had done
    something — the same failure assertCols and assertGallerySize refuse on
    the props path. */
const TRACK_CLASSES = ["blocks-gallery--2", "blocks-gallery--3", "blocks-gallery--4"];
const SIZE_CLASSES = ["is-wide", "is-bleed"];
const CROP_CLASSES = ["crop-1x1", "crop-4x3", "crop-3x2", "crop-16x9"];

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
 *               points at <Gallery>.
 */
export function assertGalleryMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${String(lineOf(source, index))}`;

  const roots = [...source.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>/g)].filter((hit) =>
    classesOf(hit[0]).includes("blocks-gallery"),
  );

  if (format === "mdx") {
    const raw = roots[0];
    if (raw) {
      throw new Error(
        [
          `A gallery is written as raw markup in a component file (${where(raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that the wrapper kept the semantics it claims — the caption/label refusals only run inside the component.",
          'Use <Gallery cols={3} caption="..."> with <Figure> members instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/gallery.md.",
        ].join(" "),
      );
    }
    return;
  }

  for (const hit of roots) {
    const tag = hit[0];
    const name = (hit[1] ?? "").toLowerCase();
    const classes = classesOf(tag);
    const at = where(hit.index);

    const refuse: (...lines: string[]) => never = (...lines) => {
      throw new Error([`${at} (gallery):`, ...lines].join(" "));
    };

    /* The count class is emitted for EVERY grid, ratio ones included: it is
       what scopes the span-clamp rules and the narrow-screen steps in
       gallery.css. Without it an unclamped span invents implicit tracks and
       breaks every row, and four images stay four thumbnails at phone
       width. */
    if (!classes.some((token) => TRACK_CLASSES.includes(token))) {
      const wrong = classes.find((token) => token.startsWith("blocks-gallery--"));
      refuse(
        wrong
          ? `the track-count class is "${wrong}", which no rule in gallery.css matches.`
          : "this gallery has no track-count class.",
        "The count class is what scopes the span clamp and the narrow-screen steps: without a matching one, a member span invents implicit tracks and breaks every row, and the grid stays at full width on a phone.",
        "Add blocks-gallery--2, --3, or --4 (a ratio grid wears the class for its track count, capped at 4).",
      );
    }

    for (const token of classes) {
      if (token.startsWith("is-") && !SIZE_CLASSES.includes(token)) {
        refuse(
          `"${token}" is not a width tier.`,
          "It matches no rule, so the gallery renders at the column width while the markup reads as though it had asked for something.",
          "Write is-wide or is-bleed, or drop the class for the column tier.",
        );
      }
      if (token.startsWith("crop-") && !CROP_CLASSES.includes(token)) {
        refuse(
          `"${token}" is not one of the named crops.`,
          "It matches no rule, so the images keep their own shapes while the markup reads as though the row had been cropped to one.",
          `Write ${CROP_CLASSES.join(", ")}, or use <Gallery aspect="..."> where a component is available.`,
        );
      }
    }

    const inner = subtree(source, hit.index, name);
    const captionTag = /<figcaption\b[^>]*>/.exec(inner);
    const hasCaption =
      captionTag !== null && classesOf(captionTag[0]).includes("blocks-gallery__caption");
    const labelledBy = attr(tag, "aria-labelledby");
    const role = attr(tag, "role");

    if (hasCaption) {
      const after = inner.slice((captionTag?.index ?? 0) + (captionTag?.[0].length ?? 0));
      const cut = after.indexOf("<");
      if (after.slice(0, cut === -1 ? 0 : cut).trim() === "") {
        refuse(
          "the gallery's <figcaption> is empty.",
          "A <figure> is only honest when there is a caption with something to say in it; an empty one announces the wrapper as figure-with-caption and then says nothing.",
          "Write the caption, or drop the figcaption and the figure wrapper together.",
        );
      }
    }

    /* The conditional wrapper, in markup: figure ⇒ caption, group ⇒ name,
       and never both names. */
    if (name === "figure" && !hasCaption) {
      refuse(
        "this gallery is a <figure> with no <figcaption>.",
        "The figure wrapper is a promise that the group is captioned; without one it announces as a figure and describes nothing.",
        'Add <figcaption class="blocks-gallery__caption" data-blocks-part="gallery-caption">…</figcaption> as the last child, or write the wrapper as a <div>.',
      );
    }

    if (name !== "figure" && hasCaption) {
      refuse(
        `this gallery is a <${name}> holding a <figcaption>.`,
        "A figcaption outside a figure is not associated with anything — the browser gives it no relationship to the images, so it reads as a stray line of text.",
        "Change the wrapper to <figure>, or drop the caption.",
      );
    }

    if (role === "group" && (labelledBy === null || labelledBy.trim() === "")) {
      refuse(
        'this gallery carries role="group" with no aria-labelledby.',
        'An unnamed group announces the word "group" and nothing else, which is noise a reader has to step through.',
        'Add <span class="blocks-visually-hidden" id="my-gallery-label">The name</span> as the first child and aria-labelledby="my-gallery-label" on the wrapper — or drop role="group" for a plain wrapper.',
      );
    }

    if (labelledBy !== null && labelledBy.trim() !== "") {
      if (hasCaption) {
        refuse(
          "this gallery has both a caption and an aria-labelledby name.",
          "The caption already names the group — for everyone, as visible document text — so a second name could only agree with it (redundant) or disagree with it (worse).",
          "Keep the caption; drop the aria-labelledby and the label span.",
        );
      }
      if (role !== "group") {
        refuse(
          'this gallery has aria-labelledby but no role="group".',
          "A name on a plain <div> reaches nothing: with no role there is no element for the name to belong to, so the label span is invisible to every reader.",
          'Add role="group", or drop the name.',
        );
      }
      for (const id of labelledBy.trim().split(/\s+/)) {
        if (namedById(source, id)) continue;
        refuse(
          `aria-labelledby points at id="${id}", and nothing in this file carries that id with text in it.`,
          "A name pointing at nothing announces as an unnamed group while the markup reads as though it had been named.",
          "Fix the id, or write the label span the copy block shows.",
        );
      }
    }
  }
}
