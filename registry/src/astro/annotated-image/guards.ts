/*
  The rules every annotated image has to satisfy, in one place, because there
  are two authoring paths and a rule enforced on only one of them is not a
  rule.

  Component-rendered content (`.mdx`) gets <AnnotatedImage>, so its guarantees
  are types plus the assertions below, run on props. Components-free content
  (plain `.md`) hand-writes <blocks-annotated-image>, so the same guarantees
  have to come from reading the source: assertAnnotatedSource is that half,
  and it accepts exactly the markup the component emits. This file is
  deliberately self-contained — no imports — so the copied skin owns every
  line of its own enforcement (conventions §8: accessibility invariants are
  BUILD ERRORS with corrective messages; every message names the file to open
  and prints the fix).

  WHAT IS BEING GUARANTEED, and why each one is a build error.

  - ALT TEXT DESCRIBING THE WHOLE IMAGE, required, never empty, with
    deliberately NO decorative escape: the annotations are ADDITIONAL to the
    alt text, not a replacement. A reader who cannot see the screenshot needs
    to know what the screenshot is before a note about one detail in it means
    anything, and an image worth five numbered callouts is not decorative.

  - EVERY MARKER RESOLVES TO ITS NOTE, positionally. Marker N points at note
    N, because the digits on both sides are generated from document order; a
    crossed pair would draw 1 and 1 while linking 1 to 3. A broken href is a
    control that goes nowhere; a note with no marker is content a sighted
    reader is never pointed at.

  - THE NAMING CONTRACT: each marker carries a SHORT visually hidden name
    ("Annotation 3" — document text, conventions §5) and points at its note
    with aria-describedby, so the note is the marker's rich DESCRIPTION by
    reference. Name by value, description by reference. This is what frees
    note bodies to carry <code>, <em>, and links as real content — nothing
    flattens them into an accessible name any more — so the guards enforce
    the short name's presence instead of the old plain-text constraint.

  - POSITIONS ARE PERCENTAGES between 0 and 100, parsed as numbers and
    re-emitted. Percentages survive responsive scaling, which pixel offsets
    do not. Parsed rather than passed through because a custom property is
    substituted into a style attribute as raw tokens, which makes an
    unvalidated one a real injection point.

  - THE NOTES ARE AN ORDERED LIST, in the document, after the image — not
    tooltips, titles, or aria-labels. The list IS the content; the discs are
    a spatial index into it.

  - UNIQUE IDS, checked across the whole document rather than within a
    block, because the association is built out of id references and that is
    the scope ids actually live in.
*/

/* --------------------------------------------------------------------------
   SHARED SHAPES
   -------------------------------------------------------------------------- */

/** One numbered callout: where it points, and what it says. */
export interface Annotation {
  /**
   * Horizontal position of the point being annotated, as a percentage of the
   * image's width. 0 is the left edge — of the picture, in every writing
   * direction; screenshots do not mirror in RTL.
   */
  x: number;
  /** Vertical position, as a percentage of the image's height. 0 is the top. */
  y: number;
  /**
   * The annotation, as plain text. For rich content — <code>, <em>, links —
   * omit `body` and fill the note through the matching named slot
   * (`slot="note-3"` for the third note) instead. Rich bodies are safe
   * because the note is no longer the marker's accessible NAME (the old
   * flattening constraint); it is its DESCRIPTION, by reference, and the
   * marker's name is the short served "Annotation 3" string.
   */
  body?: string;
}

/**
 * The two served strings this component renders. Both are document-facing:
 * the behaviour itself contains no strings at all (its strings surface is
 * empty by construction, like tabs — every word in the component is served
 * text this skin owns).
 */
export interface AnnotatedImageStrings {
  /**
   * The marker's visually hidden accessible name. `{number}` is replaced
   * with the annotation's 1-based position; a template rather than a
   * prefix/suffix pair so translators control the word order.
   */
  markerName: string;
  /** Accessible name of the marker layer (the list of discs over the image). */
  markerListLabel: string;
}

export const ANNOTATED_IMAGE_STRINGS: AnnotatedImageStrings = {
  markerName: "Annotation {number}",
  markerListLabel: "Annotations on the image",
};

/**
 * Merge helper rather than a spread (DECISIONS entry 11):
 * Partial<AnnotatedImageStrings> permits explicit `undefined` values — the
 * natural product of conditional object building — and a spread would let
 * `{ markerName: undefined }` clobber the default and render every marker
 * with no accessible name.
 */
export function mergeAnnotatedImageStrings(
  overrides?: Partial<AnnotatedImageStrings> | null,
): AnnotatedImageStrings {
  const merged = { ...ANNOTATED_IMAGE_STRINGS };
  if (overrides) {
    for (const key of Object.keys(ANNOTATED_IMAGE_STRINGS) as (keyof AnnotatedImageStrings)[]) {
      const value = overrides[key];
      if (typeof value === "string") merged[key] = value;
    }
  }
  return merged;
}

/** Renders a marker's name from the template. */
export function formatMarkerName(strings: AnnotatedImageStrings, number: number): string {
  return strings.markerName.replace("{number}", String(number));
}

/* --------------------------------------------------------------------------
   COMPONENT SIDE

   The `.mdx` half. Each assertion fails at the file that set the prop rather
   than at the page.
   -------------------------------------------------------------------------- */

/** Frames a build failure so it names the component and the offending image. */
function fail(src: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. */
  throw new Error([`<AnnotatedImage> (src: ${src}):`, ...lines].join(" "));
}

/**
 * Alt text for the image as a whole. Deliberately NOT a shared assertAlt
 * with a `decorative` escape: the message is the argument, and this
 * component must not have the escape.
 */
export function assertAnnotatedAlt(src: string, alt: string | undefined): void {
  if (typeof alt === "string" && alt.trim() !== "") return;

  fail(src, [
    "alt is required and cannot be empty.",
    "Describe the whole image the way you would for any other figure: what it is a picture of, and what it shows.",
    "The annotations do not replace it. They are read as a list after it, and a note saying what one detail does means nothing to a reader who has not been told what they are looking at.",
    "There is no decorative option here on purpose: an image worth five numbered callouts is not decorative.",
  ]);
}

/**
 * Intrinsic dimensions, so the browser reserves the box before the bytes
 * arrive and the markers have a stable frame to be percentages of. An image
 * without them shifts the layout under the reader (CLS) and under the pins.
 */
export function assertAnnotatedDimensions(src: string, width: unknown, height: unknown): void {
  const ok = (value: unknown): value is number =>
    typeof value === "number" && Number.isInteger(value) && value > 0;

  if (ok(width) && ok(height)) return;

  fail(src, [
    `width and height are required as positive whole pixel numbers (got width=${String(width)}, height=${String(height)}).`,
    "They are the image's INTRINSIC size, not a display size: the browser uses them to reserve the box before the file arrives, which is what keeps the markers pinned to a stable frame.",
    "Read them off the exported file and pass width={1472} height={984} (numbers, not strings).",
  ]);
}

/**
 * Turns an author-supplied id prefix into the fragment ids the markers and
 * notes agree on. Every character outside a conservative set is dropped
 * rather than escaped: the result lands in an `id`, in an `href` fragment,
 * and in `aria-describedby`, and the three have to be byte-identical for the
 * association to resolve.
 */
export function annotationId(prefix: string, index: number): string {
  return `${annotationIdStem(prefix)}-note-${index + 1}`;
}

/**
 * The slug step of annotationId on its own, exported because the duplicate-id
 * guard below must compare what actually RENDERS: two prefixes that differ as
 * strings ("compose" and "Compose!") can slug to the same stem, and it is the
 * stem that lands in every id, href, and aria-describedby.
 */
export function annotationIdStem(prefix: string): string {
  return prefix
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The id prefix has to survive the slug above with something left. */
export function assertAnnotatedId(src: string, prefix: string | undefined): void {
  if (typeof prefix === "string" && /[a-z0-9]/i.test(prefix)) return;

  fail(src, [
    `id is ${prefix === undefined ? "missing" : `"${String(prefix)}"`}, and it has to contain at least one letter or digit.`,
    'It is the stem of the fragment id on every note, so it has to be unique on the page and it is worth making it readable: id="compose" produces #compose-note-1.',
  ]);
}

/**
 * At least one annotation, every one positioned inside the frame, every one
 * with exactly one source of content: a plain-text `body` OR a named slot
 * (`note-N`), never both and never neither.
 *
 * The bounds are 0 to 100 rather than something narrower, because a marker
 * pinned to the very edge of a screenshot is a legitimate thing to want and
 * the frame does not clip. Keep off the last couple of percent so the disc
 * is not half outside the picture — a taste question, not a correctness one.
 *
 * @param slots The component's slot names (`Object.keys(Astro.slots)` is not
 *              available; the skin passes `[...]` built from Astro.slots.has).
 */
export function assertAnnotations(
  src: string,
  notes: Annotation[] | undefined,
  slots: readonly string[],
): void {
  if (!Array.isArray(notes) || notes.length === 0) {
    fail(src, [
      "notes is empty.",
      "An annotated image with no annotations is an ordinary figure, and a figure is lighter, so use one instead.",
    ]);
  }

  notes.forEach((note, index) => {
    const at = `notes[${index}]`;
    const slotName = `note-${index + 1}`;
    const slotted = slots.includes(slotName);
    const hasBody = typeof note?.body === "string" && note.body.trim() !== "";

    if (!slotted && !hasBody) {
      fail(src, [
        `${at} has no content.`,
        "The note is the annotation — it is what the list says and what describes the marker — so an empty one produces a numbered link to nothing.",
        `Give it a plain-text body (body: "…") or fill it with rich content through the named slot: <Fragment slot="${slotName}">…</Fragment>.`,
      ]);
    }

    if (slotted && hasBody) {
      fail(src, [
        `${at} has BOTH a body and a <Fragment slot="${slotName}">.`,
        "Only the slot would render, and the body would be a second copy of the annotation waiting to drift from the first the day one of them is edited.",
        "Keep one: delete the body to use the slot, or the slot to use the body.",
      ]);
    }

    for (const axis of ["x", "y"] as const) {
      const value = note[axis];
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        fail(src, [
          `${at}.${axis} is ${String(value)}, which is not a percentage between 0 and 100.`,
          "Positions are percentages of the image, not pixels, so that a marker stays on the detail it points at when the image is scaled.",
          "Read the coordinate off the image in whatever tool exported it, divide by the intrinsic size, and multiply by 100.",
        ]);
      }
    }
  });
}

/**
 * The two served strings have to survive an override with something left:
 * a blank markerName renders every marker as an unnamed link, and a
 * markerName without {number} names six different links with one identical
 * string, which is the same defect wearing a longer coat.
 */
export function assertAnnotatedStrings(src: string, strings: AnnotatedImageStrings): void {
  if (strings.markerName.trim() === "" || !strings.markerName.includes("{number}")) {
    fail(src, [
      `strings.markerName is "${strings.markerName}", and it has to be non-blank and contain the {number} placeholder.`,
      "It is each marker's accessible name: blank makes six unnamed links, and without {number} it makes six links that all announce identically.",
      'Write something like markerName: "Annotation {number}" in your language.',
    ]);
  }

  if (strings.markerListLabel.trim() === "") {
    fail(src, [
      "strings.markerListLabel is blank.",
      "It names the layer of discs over the image; without it a screen reader announces an anonymous list of links floating on a picture.",
      'Write something like markerListLabel: "Annotations on the image".',
    ]);
  }
}

/* --------------------------------------------------------------------------
   SOURCE SIDE

   Both formats, because the duplicate-id rule applies to both and the
   raw-markup rule applies to whichever format is not supposed to write it.
   -------------------------------------------------------------------------- */

/**
 * Blanks out fenced code and inline code spans so a post ABOUT annotated
 * images — one that quotes the markup in a fence — is not refused for the
 * markup it is explaining. Lines are replaced rather than removed so every
 * index the guards report still maps to the real line number.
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

    return line.replace(/`[^`\n]*`/g, "");
  });

  return out.join("\n");
}

/** 1-based line number of a character index, for messages that name a line. */
function lineOf(body: string, index: number): number {
  return body.slice(0, index).split("\n").length;
}

/** First captured value of an attribute in a single tag's text, or null. */
function attributeOf(tag: string, name: string): string | null {
  const found = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i").exec(tag);
  return found ? (found[1] ?? null) : null;
}

/** Whether a tag's class attribute contains the given class name. */
function hasClass(tag: string, className: string): boolean {
  const classes = attributeOf(tag, "class");
  return classes !== null && new RegExp(`(?:^|\\s)${className}(?:\\s|$)`).test(classes);
}

/**
 * Reads `style="--blocks-annotated-x: 12%; --blocks-annotated-y: 34%"` and
 * refuses anything else. Strict to the point of being fussy, deliberately:
 * this is the one attribute in the hand-written form that reaches a
 * stylesheet, and the exact shape is printed in the failure message, so
 * there is nothing to guess.
 */
function positionOf(style: string | null): { x: number; y: number } | null {
  if (!style) return null;

  const read = (axis: "x" | "y"): number | null => {
    const found = new RegExp(`--blocks-annotated-${axis}\\s*:\\s*(-?[\\d.]+)%`).exec(style);
    if (!found) return null;
    const value = Number(found[1]);
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  };

  const x = read("x");
  const y = read("y");

  return x === null || y === null ? null : { x, y };
}

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Call it from the page template that renders the body. The two formats get
 * different rules because they have different tools: `.mdx` has
 * <AnnotatedImage>, so the hand-written form is refused outright and only
 * the one thing an instance cannot check about itself is checked — whether
 * two instances on one page chose the same id. `.md` has no components at
 * all, so the hand-written HTML is the only authoring surface and every part
 * of it is checked instead.
 *
 * @param body   The raw source, e.g. `entry.body`.
 * @param file   How to name the file in an error — a path the author can
 *               open, e.g. `src/content/posts/annotated-post.md`.
 * @param format Which rule set applies.
 * @returns whether the body contains markup that needs the annotated-image
 *          runtime — render <AnnotatedImageRuntime /> when true, so a post
 *          with no annotated image ships no annotation JavaScript. Always
 *          false on `.mdx`, where <AnnotatedImage> brings its own script.
 */
export function assertAnnotatedSource(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): boolean {
  if (!body) return false;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${lineOf(source, index)}`;
  const docs = "See docs/components/annotated-image.md.";

  if (format === "mdx") {
    /* The hand-written form in a file that has a component for it. MDX
       passes the tag through as JSX, so nothing would check the alt text,
       the positions, or whether a single marker resolves. Case sensitive on
       purpose: JSX decides between an HTML element and a component on the
       case of the first letter, so <blocks-annotated-image> is the element
       this refuses and <AnnotatedImage> is the component it names as the
       replacement. */
    const raw = /<blocks-annotated-image\b/.exec(source);
    if (raw) {
      throw new Error(
        [
          `A literal <blocks-annotated-image> tag is not allowed in a component file (${where(raw.index)}).`,
          "MDX passes it straight through as JSX, so nothing checks that the image has alt text, that the positions are percentages, or that a single marker resolves to the note it claims to point at.",
          'Use <AnnotatedImage src="..." alt="..." width={0} height={0} id="..." notes={[...]} />.',
          "The hand-written form is for plain `.md` content, which has no components available.",
          docs,
        ].join(" "),
      );
    }

    /* The one thing an instance cannot check about itself: every note id is
       built from the `id` prop, so two instances given the same prefix
       produce identical id sets, and every marker in the second one silently
       points at the first one's notes. A component renders in isolation and
       cannot see its siblings; the source can. Compared by SLUGGED STEM
       rather than raw attribute, because the stem is what renders: id
       generation lowercases and strips, so "compose" and "Compose!" are
       different strings that emit byte-identical fragment ids — the exact
       cross-linking this guard exists to refuse. */
    const seen = new Map<string, { index: number; raw: string }>();

    for (const use of source.matchAll(/<AnnotatedImage\b([^>]*)/g)) {
      const prefix = attributeOf(use[1] ?? "", "id");
      if (prefix === null) continue;

      const stem = annotationIdStem(prefix);
      const first = seen.get(stem);
      if (first !== undefined) {
        const same = first.raw === prefix;
        throw new Error(
          [
            same
              ? `Two <AnnotatedImage> instances on this page both use id="${prefix}" (${where(first.index)} and ${where(use.index)}).`
              : `Two <AnnotatedImage> instances on this page use id="${first.raw}" and id="${prefix}" (${where(first.index)} and ${where(use.index)}), which render the same fragment ids: id generation lowercases and strips punctuation, so both become "${stem}-note-1" and so on.`,
            "Every note id is built from that prefix, so the second image produces the same ids as the first, and each of its markers links to the first image's notes instead of its own.",
            "Give each one its own id.",
            docs,
          ].join(" "),
        );
      }

      seen.set(stem, { index: use.index, raw: prefix });
    }

    return false;
  }

  /* Case insensitive from here down: a post is HTML, and HTML tag and
     attribute names are not case sensitive. */
  const blocks = source.matchAll(
    /<blocks-annotated-image\b[^>]*>([\s\S]*?)<\/blocks-annotated-image>/gi,
  );
  let found = false;

  /* Ids live in the document, not in the block, so duplicates are collected
     across every annotated image in the post. */
  const ids = new Map<string, number>();

  for (const hit of blocks) {
    found = true;

    const inner = hit[1] ?? "";
    const at = where(hit.index);

    /* Explicit function-type annotation, not just an arrow return type:
       TypeScript only treats calls as unreachable-code assertions when the
       called identifier's declared type is a never-returning function. */
    const refuse: (...lines: string[]) => never = (...lines) => {
      throw new Error([`${at} (<blocks-annotated-image>):`, ...lines, docs].join(" "));
    };

    /* The image. alt with no decorative escape, and intrinsic dimensions so
       the pins have a stable frame to be percentages of. */
    const image = /<img\b[^>]*>/i.exec(inner);
    if (!image) {
      refuse(
        "there is no <img> inside this block, so the annotations point at nothing.",
        "The image is the first child of the frame.",
      );
    }

    const alt = attributeOf(image[0], "alt");
    if (alt === null || alt.trim() === "") {
      refuse(
        "the image has no alt text.",
        "The annotations are read as a list after it, not instead of it, so a reader who cannot see the screenshot needs to be told what the screenshot is before any note about a detail in it means anything.",
        'Write alt="..." describing the whole image. There is no decorative option here.',
      );
    }

    for (const dimension of ["width", "height"] as const) {
      const value = attributeOf(image[0], dimension);
      if (value === null || !/^\d+$/.test(value.trim()) || Number(value) <= 0) {
        refuse(
          `the image has no usable ${dimension} attribute.`,
          "Intrinsic pixel dimensions are what let the browser reserve the box before the file arrives, which is what keeps the markers pinned to a stable frame instead of one that shifts under them.",
          `Write ${dimension}="…" with the image file's own pixel ${dimension}.`,
        );
      }
    }

    /* The marker layer's open tag. The same rule assertAnnotatedStrings
       enforces on the component path — a rule enforced on only one path is
       not a rule (see the header): the stylesheet removes the bullets and
       Safari drops list semantics from a list whose list-style is none, so
       role="list" has to be restated by hand; and without an aria-label a
       screen reader announces an anonymous list of links floating on a
       picture. */
    const markersTag = [...inner.matchAll(/<ul\b[^>]*>/gi)]
      .map((match) => match[0])
      .find((tag) => hasClass(tag, "blocks-annotated-image__markers"));

    if (markersTag === undefined) {
      refuse(
        "there is no marker layer in this block.",
        'The discs live inside the frame, over the image, in <ul class="blocks-annotated-image__markers" role="list" aria-label="Annotations on the image"> with one pin per note.',
      );
    }

    if (attributeOf(markersTag, "role") !== "list") {
      refuse(
        'the marker layer has no role="list".',
        "The stylesheet removes the list bullets, and Safari drops list semantics from a list whose list-style is none, so the role has to be restated for the markers to announce as a list at all.",
        'Write role="list" on the <ul class="blocks-annotated-image__markers"> element.',
      );
    }

    if ((attributeOf(markersTag, "aria-label") ?? "").trim() === "") {
      refuse(
        "the marker layer has no aria-label.",
        "It names the layer of discs over the image; without it a screen reader announces an anonymous list of links floating on a picture.",
        'Write aria-label="Annotations on the image" (in your language) on the <ul class="blocks-annotated-image__markers"> element.',
      );
    }

    /* Whole <a>…</a> spans (open tag AND inner content: the digit and the
       hidden name live inside), filtered down to marker links by the class
       on the OPEN tag only, so a class on some element inside cannot make a
       plain prose link count as a marker. */
    const markers = [...inner.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].filter((match) =>
      hasClass(/<a\b[^>]*>/i.exec(match[0] ?? "")?.[0] ?? "", "blocks-annotated-image__marker"),
    );
    const notes = [
      ...inner.matchAll(
        /<li\b[^>]*\bclass\s*=\s*"[^"]*\bblocks-annotated-image__note\b[^"]*"[^>]*>([\s\S]*?)<\/li>/gi,
      ),
    ];

    if (notes.length === 0) {
      refuse(
        "there are no notes in this block.",
        'The annotations are an ordered list after the image, and that list is the content: <ol class="blocks-annotated-image__notes"> with one <li class="blocks-annotated-image__note" id="..." tabindex="-1"> per annotation.',
      );
    }

    if (markers.length !== notes.length) {
      refuse(
        `there are ${markers.length} markers and ${notes.length} notes.`,
        "Every marker is a link to a note and every note is pointed at by a marker, so the two lists are the same length and in the same order.",
        "The visible numbering on both sides follows document order, so an extra marker does not renumber, it just links two markers to the same note.",
      );
    }

    notes.forEach((match, index) => {
      const tag = /<li\b[^>]*>/i.exec(match[0] ?? "")?.[0] ?? "";
      const noteInner = match[1] ?? "";
      const noteId = attributeOf(tag, "id");

      if (!noteId) {
        refuse(
          `note ${index + 1} has no id.`,
          "The marker links to it by fragment and describes itself from it with aria-describedby, and both are id references.",
        );
      }

      const first = ids.get(noteId);
      if (first !== undefined) {
        refuse(
          `id="${noteId}" is used twice in this document (already at line ${first}).`,
          "Both markers resolve to whichever one the browser finds first, so one annotation becomes unreachable and the other is pointed at by two markers.",
          "Ids are unique per document, so prefix them with something specific to the image.",
        );
      }
      ids.set(noteId, lineOf(source, hit.index));

      /* The note has to be able to receive focus: the marker is a fragment
         link, and a fragment link moves focus as well as the viewport only
         when its target can hold focus. Without this, following a marker
         scrolls the note into view and leaves focus behind on the image,
         stranding a keyboard reader in the picture. */
      if (attributeOf(tag, "tabindex") !== "-1") {
        refuse(
          `note ${index + 1} has no tabindex="-1".`,
          "The marker is a fragment link, and a fragment link moves focus as well as the viewport only when its target can hold focus.",
          "Without it, following a marker scrolls the note into view and leaves focus behind on the image.",
        );
      }

      /* The note is the content, so it has to say something. Rich markup is
         welcome (the note is a description, not a name — see the header);
         what is refused is a note whose text boils away to nothing. */
      if (noteInner.replace(/<[^>]*>/g, "").trim() === "") {
        refuse(
          `note ${index + 1} is empty.`,
          "The note is the annotation. An empty one produces a numbered link to nothing.",
        );
      }
    });

    markers.forEach((match, index) => {
      const tag = /<a\b[^>]*>/i.exec(match[0] ?? "")?.[0] ?? "";
      const noteTag = /<li\b[^>]*>/i.exec(notes[index]?.[0] ?? "")?.[0] ?? "";
      const expected = attributeOf(noteTag, "id");
      const href = attributeOf(tag, "href");
      const describedby = attributeOf(tag, "aria-describedby");
      const inner = match[1] ?? "";

      if (href !== `#${expected}`) {
        refuse(
          `marker ${index + 1} links to ${href ?? "(no href)"}, and note ${index + 1} has id="${expected}".`,
          "Marker N points at note N. The digit on the marker and the number in the list both follow document order, so a crossed pair is drawn as 1 and 1 while linking 1 to something else.",
          `Write href="#${expected}".`,
        );
      }

      /* The note is the marker's rich description, referenced rather than
         copied: one string, in the list, where the content belongs. */
      if (describedby !== expected) {
        refuse(
          `marker ${index + 1} has aria-describedby="${describedby ?? "(missing)"}" and should have aria-describedby="${expected}".`,
          "The marker's short name says which annotation it is; the note itself reaches assistive technology as the marker's description, by reference, so the text exists in exactly one place and the note stays free to carry code, emphasis, and links.",
        );
      }

      /* The visible digit: real document text, hidden from assistive
         technology because a number over a picture means nothing to a reader
         who is not looking at one. It must agree with the marker's position,
         because the <ol> below numbers itself from the same order. */
      const digit =
        /<span\b[^>]*\bclass\s*=\s*"[^"]*\bblocks-annotated-image__digit\b[^"]*"[^>]*>([^<]*)<\/span>/i.exec(
          inner,
        );
      const digitTag = digit ? (/<span\b[^>]*>/i.exec(digit[0])?.[0] ?? "") : "";

      if (!digit || attributeOf(digitTag, "aria-hidden") !== "true") {
        refuse(
          `marker ${index + 1} has no aria-hidden digit span.`,
          "The visible number is document text hidden from assistive technology, because it only means something next to the picture; the accessible name is the visually hidden span beside it.",
          `Write <span class="blocks-annotated-image__digit" aria-hidden="true">${index + 1}</span> inside the marker.`,
        );
      }

      if ((digit[1] ?? "").trim() !== String(index + 1)) {
        refuse(
          `marker ${index + 1} draws the digit "${(digit[1] ?? "").trim()}".`,
          "The digit has to match the marker's position, because the ordered list below numbers itself from document order and the two would silently disagree.",
          `Write ${index + 1}.`,
        );
      }

      /* The short name. Document text rather than aria-label (conventions
         §5): it survives machine translation and composes into the
         accessible name the way a label attribute does not. */
      const name =
        /<span\b[^>]*\bclass\s*=\s*"[^"]*\bblocks-visually-hidden\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i.exec(
          inner,
        );

      if (!name || (name[1] ?? "").replace(/<[^>]*>/g, "").trim() === "") {
        refuse(
          `marker ${index + 1} has no visually hidden name.`,
          "The marker's accessible name is a short piece of real document text, so the link announces which annotation it is without flattening the whole note into a link name.",
          `Write <span class="blocks-visually-hidden">Annotation ${index + 1}</span> inside the marker, after the digit.`,
        );
      }
    });

    /* Positions live on the list item that wraps each marker, because that
       is the element the stylesheet positions. */
    const pins = [
      ...inner.matchAll(
        /<li\b[^>]*\bclass\s*=\s*"[^"]*\bblocks-annotated-image__pin\b[^"]*"[^>]*>/gi,
      ),
    ];

    if (pins.length !== markers.length) {
      refuse(
        `there are ${pins.length} positioned pins and ${markers.length} markers.`,
        'Each marker sits inside <li class="blocks-annotated-image__pin" style="--blocks-annotated-x: 0%; --blocks-annotated-y: 0%">, which is what positions it.',
      );
    }

    pins.forEach((match, index) => {
      if (positionOf(attributeOf(match[0] ?? "", "style")) === null) {
        refuse(
          `pin ${index + 1} has no usable position.`,
          'Write style="--blocks-annotated-x: 12%; --blocks-annotated-y: 34%" with both values as percentages between 0 and 100.',
          "Percentages rather than pixels, so the marker stays on the detail it points at when the image scales.",
        );
      }
    });
  }

  return found;
}
