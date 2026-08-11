/*
  The rules every content image has to satisfy, ported from the source
  system's image-guards into the kit's guard shape: accessibility invariants
  are BUILD ERRORS with corrective messages, not lint warnings (conventions
  §8), because every one of these mistakes renders a page that looks
  completely fine in a diff and in review.

  What is being guaranteed, and why each one is a build error rather than a
  review comment:

  - width and height. Without them the browser cannot reserve the box, so
    the page reflows when the image decodes. Layout shift is unfixable at
    render time: intrinsic size is not knowable without fetching the file.
  - alt. Never inferable. An image with no alt attribute is announced as
    its filename, which is worse than silence.
  - an empty alt has to say it meant it. alt="" and a missing alt look
    identical in a diff and mean opposite things, so a deliberately
    decorative image is an explicit prop, and the contradictory
    combinations (decorative+alt, decorative+caption, decorative+zoom,
    decorative+long description) each refuse with the reason.
  - srcset without sizes. Width-descriptor candidates default their sizes
    to 100vw, so the browser downloads the viewport-width file for a
    reading-column figure — silently, on every visit, at mobile data
    prices. The pair travels together or not at all.

  Deliberately self-contained (no imports), so the copied skin owns every
  line of its own enforcement, and framework-free: the same functions serve
  the Astro component, a plain object from any CMS, or a test.
*/

export type FigureSizeValue = "column" | "wide" | "bleed";
export type FigureFrameValue = "raised" | "plain" | "hairline";

/** Frames a build failure so it names the component and the offending
    image. One line per sentence joined with spaces, not a code block:
    Astro collapses newlines when it reports a prerender failure, so a
    multi-line message arrives as a run-on either way. This reads the same
    in a terminal and in the browser overlay. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * Intrinsic pixel dimensions, and the reason they are checked at runtime
 * when they are already required by the type: width={0} type-checks, and a
 * zero that never got replaced is the single most likely way this ends up
 * wrong — it is exactly the case a required prop cannot catch.
 */
export function assertDimensions(
  component: string,
  src: string,
  width: number,
  height: number,
): void {
  for (const [name, value] of [
    ["width", width],
    ["height", height],
  ] as const) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      fail(component, src, [
        `${name} is ${String(value)}, which cannot reserve the image's box, so the page will reflow when it decodes.`,
        "Pass the real intrinsic pixel dimensions of the file.",
      ]);
    }
  }
}

/**
 * Alt text, or an explicit statement that there is none to give.
 *
 * `decorative` is not a shortcut for "I have not written it yet". It
 * renders alt="" and role="presentation", which removes the image from the
 * accessibility tree, and that is only correct when the surrounding text
 * already carries everything the image says.
 */
export function assertAlt(
  component: string,
  src: string,
  alt: string | undefined,
  decorative: boolean,
): void {
  if (decorative) {
    if (alt !== undefined && alt !== "") {
      fail(component, src, [
        "decorative and alt were both set, and they contradict each other.",
        "A decorative image is removed from the accessibility tree, so its alt text would never be read.",
        "Drop decorative if the image carries meaning, or drop alt if it does not.",
      ]);
    }
    return;
  }

  if (typeof alt !== "string" || alt.trim() === "") {
    fail(component, src, [
      "alt is required and cannot be empty.",
      "Describe what the image shows in this context, not what the file is.",
      'If the image genuinely carries nothing the surrounding text does not already say, pass decorative instead, which renders alt="" and role="presentation".',
    ]);
  }
}

/**
 * A caption on an image that is hidden from assistive technology is a
 * caption for an image that, as far as the accessibility tree is
 * concerned, is not there.
 */
export function assertCaptionable(
  component: string,
  src: string,
  caption: string | undefined,
  decorative: boolean,
): void {
  if (decorative && caption) {
    fail(component, src, [
      "decorative and caption were both set.",
      "A captioned image is being described to the reader, which is the opposite of decorative.",
      "Keep the caption and write real alt text, or drop both.",
    ]);
  }
}

/**
 * The enlarged view's trigger is named by the image's own alt text, so a
 * decorative image would produce a button that announces an action with no
 * object. The two props ask for opposite things: one says this picture is
 * worth inspecting, the other says it says nothing the text does not.
 * (The lightbox runtime enforces the same rule at enhancement time for
 * hand-written markup — no alt, no trigger.)
 */
export function assertZoomable(
  component: string,
  src: string,
  zoom: boolean,
  decorative: boolean,
): void {
  if (zoom && decorative) {
    fail(component, src, [
      "zoom and decorative were both set, and they contradict each other.",
      "A decorative image is removed from the accessibility tree, so the button that opens it would have nothing to name it with.",
      "Write real alt text if the image is worth enlarging, or drop zoom if it is not.",
    ]);
  }
}

/**
 * A long description is a description, so it cannot describe an image the
 * accessibility tree does not contain — the same contradiction as
 * caption+decorative, refused for the same reason.
 */
export function assertDescribable(
  component: string,
  src: string,
  hasLongDescription: boolean,
  decorative: boolean,
): void {
  if (hasLongDescription && decorative) {
    fail(component, src, [
      "a long-description slot and decorative were both provided.",
      "The long description is associated to the image with aria-describedby, and a decorative image is removed from the accessibility tree, so the description would describe nothing.",
      "Write real alt text (the description supplements it), or drop the long-description slot.",
    ]);
  }
}

/**
 * srcset and sizes travel together whenever the candidates carry width
 * descriptors: without sizes the browser assumes 100vw and downloads the
 * viewport-width candidate for a figure that renders at the reading
 * measure — a silent bandwidth defect on every visit. Density (x)
 * descriptors need no sizes and pass without one.
 */
export function assertResponsive(
  component: string,
  src: string,
  srcset: string | undefined,
  sizes: string | undefined,
): void {
  if (srcset === undefined) return;

  if (srcset.trim() === "") {
    fail(component, src, ["srcset is empty.", "Pass real candidates or omit the prop entirely."]);
  }

  const hasWidthDescriptors = /\s\d+w(\s*,|\s*$)/.test(srcset);
  if (hasWidthDescriptors && (sizes === undefined || sizes.trim() === "")) {
    fail(component, src, [
      "srcset uses width descriptors but no sizes was passed.",
      "Without sizes the browser assumes the image spans the whole viewport (100vw) and downloads the largest candidate for a reading-column figure.",
      'Pass sizes describing the rendered width, e.g. sizes="(max-width: 46rem) 100vw, 46rem".',
    ]);
  }
}

/** The width tier. Anything not exactly one of the three is a typo that
    would silently render at the reading measure while looking as if it
    had done something. */
export function assertSize(component: string, src: string, size: unknown): void {
  if (size !== undefined && size !== "column" && size !== "wide" && size !== "bleed") {
    fail(component, src, [
      `size=${JSON.stringify(size)} is not "column", "wide", or "bleed".`,
      "Anything else silently renders at the reading measure. For a custom tier, keep a standard size and override --blocks-figure-wide (or --blocks-figure-bleed-max) via a class.",
    ]);
  }
}

/** The frame preset. Same typo shape as size. */
export function assertFrame(component: string, src: string, frame: unknown): void {
  if (frame !== undefined && frame !== "raised" && frame !== "plain" && frame !== "hairline") {
    fail(component, src, [
      `frame=${JSON.stringify(frame)} is not "raised", "plain", or "hairline".`,
      "Anything else silently renders the raised default while reading as if it had done something.",
    ]);
  }
}

/** The gallery span. Checked at runtime although the type is a union
    because MDX — the authoring path these components target — does not
    type-check component props, and a `blocks-span-5` class matches no
    grid rule. Same typo shape as size. */
export function assertSpan(component: string, src: string, span: unknown): void {
  if (span !== undefined && span !== 2 && span !== 3 && span !== 4) {
    fail(component, src, [
      `span={${JSON.stringify(span)}} is not 2, 3, or 4.`,
      "Anything else emits a class no grid rule matches and silently renders a one-track figure while reading as if it had done something.",
    ]);
  }
}

/**
 * The dark-variant pair travels together: the dark `<source>` only
 * renders when srcDark exists, so srcsetDark alone is a prop that
 * silently does nothing — the same diff-invisible shape as a forgotten
 * alt. (The dark candidates' own width-descriptors-need-sizes rule is
 * assertResponsive's, called on the pair separately; this guard covers
 * only the pairing.)
 */
export function assertDarkVariant(
  component: string,
  src: string,
  srcDark: string | undefined,
  srcsetDark: string | undefined,
): void {
  if (srcsetDark !== undefined && (srcDark === undefined || srcDark.trim() === "")) {
    fail(component, src, [
      "srcsetDark was passed but srcDark was not.",
      "The dark <source> is only rendered when srcDark exists, so srcsetDark alone is silently dropped and every reader gets the light image.",
      "Pass srcDark (the dark fallback file) alongside srcsetDark, or drop srcsetDark.",
    ]);
  }
}

/**
 * Turns `"4 / 3"`, `"16/9"`, or a bare `"1"` into a validated CSS ratio.
 *
 * Parsed and re-emitted rather than passed through: a custom property is
 * substituted into a declaration as raw tokens, so an unvalidated one is a
 * real injection point and not a theoretical one.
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
    throw new Error(
      `<${component}> aspect "${aspect}" is not a ratio. Write "4 / 3", "16 / 9", or "1".`,
    );
  }

  return parts.join(" / ");
}

/*
  A deterministic per-build id sequence, ported from the source system's
  nextMediaId: ids minted for caption/long-description association only
  have to be unique per document, and a counter keeps the built HTML
  byte-stable between builds — a randomUUID here would make every build a
  full-site diff and bury real changes.
*/
let mediaId = 0;

export function nextFigureId(): string {
  mediaId += 1;
  return `blocks-figure-${mediaId}`;
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE — for projects whose authors hand-write figure HTML in
   component-free markdown. Call from your content loader with the raw body
   and a DISPLAY PATH the author can open (the kit cannot know a consumer's
   content layout, and a guard message must name a file — the same contract
   as the kit's other markup guards).
   -------------------------------------------------------------------------- */

/**
 * Blanks out fenced code blocks and inline code spans, so a post that
 * documents this very syntax does not fail on its own examples. Content is
 * replaced with blank lines rather than deleted so reported line numbers
 * still point at the real line.
 */
function stripCode(body: string): string {
  const lines = body.split("\n");
  let fence: string | null = null;

  const out = lines.map((line) => {
    const opener = /^\s*(`{3,}|~{3,})/.exec(line);

    if (fence) {
      if (opener && line.trim().startsWith(fence)) fence = null;
      return "";
    }

    if (opener) {
      fence = opener[1] ?? null;
      return "";
    }

    /* Indented code blocks are not stripped: catching them properly means
       tracking list context, and an <img> indented four spaces in a post
       is far more likely a real one that got over-indented than a code
       sample. */
    return line.replace(/`[^`\n]*`/g, "");
  });

  return out.join("\n");
}

function lineOf(body: string, index: number): number {
  return body.slice(0, index).split("\n").length;
}

/**
 * Reads a content body and refuses the mistakes the component refuses, on
 * the authoring path that has no component to refuse them.
 *
 * @param body   The raw markdown/HTML source.
 * @param file   A display path for the error message — the file the author
 *               should open, e.g. `src/content/posts/my-post.md`.
 * @param format `"md"` checks hand-written <img> tags attribute by
 *               attribute. `"mdx"` refuses literal <img> outright: there
 *               is a component for it, and MDX passes literal JSX straight
 *               through where nothing checks it.
 */
export function assertFigureMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${String(lineOf(source, index))}`;

  if (format === "mdx") {
    const raw = /<img\b/.exec(source);
    if (raw) {
      throw new Error(
        [
          `A literal <img> tag is not allowed here (${where(raw.index)}).`,
          "MDX passes it straight through as JSX, so nothing checks that it carries width, height, or alt, and an image with no dimensions reflows the page when it decodes.",
          'Use <Figure src="..." alt="..." width={0} height={0} /> with the real intrinsic pixel size, and wrap several in <Gallery>.',
        ].join(" "),
      );
    }
    return;
  }

  /* Markdown image syntax cannot carry width and height, so it cannot
     reserve its box. */
  const markdown = /!\[[^\]]*\]\(([^)\s]+)/.exec(source);
  if (markdown) {
    throw new Error(
      [
        `Markdown image syntax is not allowed here (${where(markdown.index)}, src: ${markdown[1] ?? ""}).`,
        "It carries no width or height, so it cannot reserve its own space and the page reflows when it decodes.",
        "Write the image as HTML instead:",
        `<figure class="blocks-figure"><img class="blocks-figure__media" src="${markdown[1] ?? ""}" alt="" width="0" height="0" loading="lazy" decoding="async"></figure>`,
        "filling in the real alt text and the real intrinsic pixel dimensions.",
      ].join(" "),
    );
  }

  /* Every hand-written <img> carries what the component would have given
     it. */
  const tags = /<img\b[^>]*>/g;

  for (const hit of source.matchAll(tags)) {
    const tag = hit[0];
    /* All three HTML quoting forms — double-quoted, single-quoted, and
       unquoted (which the spec permits) — or the guard would misdiagnose
       a hand-written width='800' as a MISSING width and print a fix for
       an attribute that already exists. An unquoted value runs to the
       first character HTML would end it at. */
    const attr = (name: string): string | null => {
      const found = new RegExp(
        `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`,
        "i",
      ).exec(tag);
      return found ? (found[1] ?? found[2] ?? found[3] ?? "") : null;
    };

    const src = attr("src") ?? "(no src)";
    const at = where(hit.index);

    /* Annotated on the const, not just on the arrow: TypeScript only
       treats a call as never-returning for control-flow analysis when the
       call target carries an explicit type annotation, and the narrowing
       after the alt check depends on it. */
    const refuse: (...lines: string[]) => never = (...lines) => {
      throw new Error([`${at} (src: ${src}):`, ...lines].join(" "));
    };

    for (const name of ["width", "height"] as const) {
      const raw = attr(name);
      if (raw === null) {
        refuse(
          `this <img> has no ${name} attribute, so it cannot reserve its box and the page will reflow when it decodes.`,
          `Add ${name}="..." with the real intrinsic pixel size of the file.`,
        );
      }
      const value = Number(raw);
      if (!Number.isInteger(value) || value <= 0) {
        refuse(`${name}="${raw}" is not a positive whole number of pixels.`);
      }
    }

    const alt = attr("alt");
    if (alt === null) {
      refuse(
        "this <img> has no alt attribute, so a screen reader announces its filename.",
        'Add alt="..." describing what the image shows here.',
        'If it genuinely says nothing the surrounding text does not, write alt="" role="presentation" to mark it decorative on purpose.',
      );
    }
    if (
      alt.trim() === "" &&
      !/\brole\s*=\s*(?:"presentation"|'presentation'|presentation(?=[\s/>]))/i.test(tag)
    ) {
      refuse(
        'alt="" with no role="presentation" is indistinguishable from a forgotten alt attribute.',
        'Add role="presentation" if the image really is decorative, or write the alt text.',
      );
    }

    const loading = attr("loading");
    if (loading !== "lazy" && loading !== "eager") {
      refuse(
        "this <img> has no loading attribute.",
        'Add loading="lazy" for anything below the fold, which is nearly everything in a post body, or loading="eager" for an image visible on arrival.',
      );
    }
  }
}
