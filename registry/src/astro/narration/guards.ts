/*
  The rules a narration player has to satisfy, in one place, ported from the
  source system's zod superRefine (checkNarration) into the kit's guard shape:
  accessibility invariants are BUILD ERRORS with corrective messages, not lint
  warnings (conventions §8), because every one of these mistakes renders a
  page that looks completely fine.

  THE ONE RULE THAT MATTERS MOST is all-or-nothing naming: an audio file with
  no title is an unlabelled control for a screen reader user. The served state
  makes it concrete — the title text is what names the native <audio> (and,
  enhanced, the whole region) — so a URL without a title is unshippable, and a
  title or duration without a URL is dead frontmatter describing a player that
  will never render.

  Deliberately self-contained (no imports), so the copied skin owns every line
  of its own enforcement, and framework-free: the same function serves an
  Astro content collection, a plain object from any CMS, or a test.
*/

/** The narrowed, render-ready shape — the skin's required props. */
export interface NarrationData {
  src: string;
  title: string;
  duration?: string;
}

/** Display-only "M:SS" (or "H:MM:SS"-ish up to 999 minutes), as the source
    schema allowed. The player reads the REAL duration off the media element;
    this string only holds the total's place until metadata arrives. */
const DURATION_SHAPE = /^\d{1,3}:[0-5]\d$/;

/** The playbackRate range engines actually support: the HTML spec permits a
    NotSupportedError outside a UA's supported range, and Chromium throws
    outside [0.0625, 16] — so a value beyond these bounds is a speed pill
    that throws on click. Mirrored by the runtime's parseSpeeds. */
const RATE_MIN = 0.0625;
const RATE_MAX = 16;

/** Frames a build failure so it names the component and prints the fix.
    One line joined with spaces: Astro collapses newlines when reporting a
    prerender failure, so a multi-line message arrives as a run-on either
    way. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/* --------------------------------------------------------------------------
   COMPONENT SIDE — called by Narration.astro on its own props, so a bad prop
   fails at the file that set it.
   -------------------------------------------------------------------------- */

export interface NarrationProps {
  src: unknown;
  title: unknown;
  duration?: unknown;
  badge?: unknown;
  speeds?: unknown;
  attribution?: unknown;
  artwork?: unknown;
}

export function assertNarrationProps(props: NarrationProps): void {
  const { src, title, duration, badge, speeds, attribution, artwork } = props;

  if (typeof src !== "string" || src.trim() === "") {
    fail("Narration", 'src=""', [
      "src is required and cannot be blank.",
      "It is the audio file the player plays — any HTTPS (or site-relative) URL a browser can stream.",
      "If this entry has no narration, render nothing instead of an empty player.",
    ]);
  }

  if (typeof title !== "string" || title.trim() === "") {
    fail("Narration", `src: ${src}`, [
      "title is required and cannot be blank.",
      "An audio file with no title is an unlabelled control for a screen reader user:",
      "the title is the visible text that names the served native player and, once enhanced, the whole narration region.",
      'Write what the audio IS ("Narrated by the author", or the article\'s own title) and pass it as title.',
    ]);
  }

  if (duration !== undefined) {
    if (typeof duration !== "string" || !DURATION_SHAPE.test(duration)) {
      fail("Narration", `title: ${title}`, [
        `duration must look like 3:55 (minutes:seconds), got ${JSON.stringify(duration)}.`,
        "It is display-only scaffolding — the player reads the real duration off the media element —",
        "so a malformed value would sit visibly wrong until metadata arrives. Fix the string or omit it.",
      ]);
    }
  }

  if (badge !== undefined && (typeof badge !== "string" || badge.trim() === "")) {
    fail("Narration", `title: ${title}`, [
      "badge, when provided, cannot be blank — an empty badge renders a stray uppercase gap above the title.",
      'Pass the short label you mean ("AI narrated", "Audio version") or omit the prop entirely.',
    ]);
  }

  if (speeds !== undefined) {
    const shaped =
      Array.isArray(speeds) &&
      speeds.length > 0 &&
      speeds.every(
        (value): value is number =>
          typeof value === "number" &&
          Number.isFinite(value) &&
          value >= RATE_MIN &&
          value <= RATE_MAX,
      );
    if (!shaped) {
      fail("Narration", `title: ${title}`, [
        `speeds must be a non-empty array of numbers between ${RATE_MIN} and ${RATE_MAX}, got ${JSON.stringify(speeds)}.`,
        "It is the cycle the speed button walks, in order, e.g. [0.75, 1, 1.5, 2].",
        "The bounds are the playbackRate range engines support — a value outside them is a speed button that throws on activation.",
      ]);
    }
    /* Duplicates are unreachable speeds, not a style problem: the cycle
       advances by indexOf, which always finds the FIRST twin, so everything
       after a duplicate can never be reached by clicking. */
    if (new Set(speeds).size !== speeds.length) {
      fail("Narration", `title: ${title}`, [
        `speeds contains duplicate values: ${JSON.stringify(speeds)}.`,
        "The speed button cycles by position of the current value, so a duplicate traps the cycle at its first occurrence",
        "and every speed after it becomes unreachable. Remove the duplicates.",
      ]);
    }
    /* An accessibility invariant, not advice (conventions §8): sub-1x is
       the half of this feature that exists for listeners with processing
       disabilities, and a cycle that never goes at or below 1x shuts out
       the one group a narration player exists for more than anyone. */
    if (!speeds.some((value) => value <= 1)) {
      fail("Narration", `title: ${title}`, [
        `speeds must include a value at or below 1, got ${JSON.stringify(speeds)}.`,
        "Slower-than-recorded speech is the option listeners with processing disabilities need most —",
        "a cycle of only fast speeds removes the accessibility half of the feature.",
        "Add 1 (or a sub-1x value such as 0.75) to the array, or omit speeds for the default [0.75, 1, 1.5, 2].",
      ]);
    }
  }

  if (attribution !== undefined) {
    const shaped =
      attribution !== null &&
      typeof attribution === "object" &&
      typeof (attribution as { label?: unknown }).label === "string" &&
      (attribution as { label: string }).label.trim() !== "" &&
      typeof (attribution as { href?: unknown }).href === "string" &&
      (attribution as { href: string }).href.trim() !== "";
    if (!shaped) {
      fail("Narration", `title: ${title}`, [
        "attribution, when provided, must be { label, href } with both non-empty.",
        "A label without a destination is a dead link; a bare href announces as its URL.",
        'Example: attribution={{ label: "Narrated with ElevenLabs", href: "https://…" }} — nothing is baked in.',
      ]);
    }
  }

  if (artwork !== undefined && (typeof artwork !== "string" || artwork.trim() === "")) {
    fail("Narration", `title: ${title}`, [
      "artwork, when provided, must be a non-blank image URL.",
      "It only feeds the Media Session lock-screen card; omit it and lock screens show the title alone.",
    ]);
  }
}

/* --------------------------------------------------------------------------
   FRONTMATTER SIDE — the source system's checkNarration + getNarration in one
   framework-free function, for content-collection pipelines.

   Call it from the page template (or schema refinement) with the three loose
   fields and a path the author can open; it throws the all-or-nothing
   violations and narrows the rest:

     const narration = narrationFromFrontmatter(entry.data, `src/content/posts/${entry.id}.mdx`);
     {narration && <Narration {...narration} />}

   A non-null result can render a labelled player without another existence
   check — that is the entire point of the narrowing.
   -------------------------------------------------------------------------- */

export interface NarrationFrontmatter {
  audioUrl?: string | undefined;
  audioTitle?: string | undefined;
  audioDuration?: string | undefined;
}

export function narrationFromFrontmatter(
  data: NarrationFrontmatter,
  file: string,
): NarrationData | null {
  const { audioUrl, audioTitle, audioDuration } = data;

  if (audioUrl !== undefined && audioUrl.trim() !== "") {
    if (audioTitle === undefined || audioTitle.trim() === "") {
      throw new Error(
        [
          `audioTitle is required when audioUrl is set (${file}).`,
          "An audio file with no title is an unlabelled control for a screen reader user:",
          "the title names the player in both its served and enhanced states.",
          "Add audioTitle to the frontmatter, or remove audioUrl.",
        ].join(" "),
      );
    }
    if (audioDuration !== undefined && !DURATION_SHAPE.test(audioDuration)) {
      throw new Error(
        [
          `audioDuration must look like 3:55, got ${JSON.stringify(audioDuration)} (${file}).`,
          "It is display-only; the player reads the real duration off the media element. Fix it or remove it.",
        ].join(" "),
      );
    }
    return {
      src: audioUrl,
      title: audioTitle,
      ...(audioDuration !== undefined ? { duration: audioDuration } : {}),
    };
  }

  if (
    (audioTitle !== undefined && audioTitle.trim() !== "") ||
    (audioDuration !== undefined && audioDuration.trim() !== "")
  ) {
    throw new Error(
      [
        `audioTitle and audioDuration have no meaning without audioUrl (${file}).`,
        "They describe a player that will never render, which usually means the URL was deleted and the naming was left behind.",
        "Add the audioUrl back, or remove the leftover fields.",
      ].join(" "),
    );
  }

  return null;
}
