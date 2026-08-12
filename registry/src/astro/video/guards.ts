/*
  The rules an embedded video has to satisfy, ported from the source
  system's media-guards into the kit's guard shape: accessibility invariants
  are BUILD ERRORS with corrective messages, not lint warnings (conventions
  §8), because every one of these mistakes renders a page that looks
  completely finished.

  THE RULE THAT IS THE PRODUCT: there are exactly two legal states. A
  <video> ships with a real <track kind="captions">, or it carries `silent`
  — a claim that the file has no meaningful audio — and then owes a text
  equivalent instead (SC 1.2.1: silent video is video-only content). There
  is no third state and no warning tier, only a failed build, because a
  video with speech and no captions is unreadable to a deaf viewer and it is
  the requirement nobody notices is missing, precisely because the page
  looks finished without it.

  `silent` does not end the obligation, it swaps it — and here, unlike the
  source, the claim is also PROBED where the toolchain allows: when ffprobe
  is on PATH and the file is reachable on disk, a `silent` video whose file
  carries an audio stream fails the build (probeSilentClaim below). Where
  ffprobe or the file is absent the probe skips gracefully — it is
  best-effort verification of an author claim, never a build dependency —
  and probe="off" is the documented escape hatch for a genuinely
  silent-but-muxed audio track.

  TWO AUTHORING PATHS, ONE RULE SET. Component-rendered videos get the
  assert* functions below on their own props. Hand-written video markup —
  the copy block in docs/components/video.md, for markdown pipelines with
  no component layer — gets assertVideoMarkup(), which reads the raw source
  string and refuses the same mistakes. A rule enforced on one of two
  published authoring paths is not a rule (conventions §8, AGENTS.md
  non-negotiable 6).

  Deliberately self-contained (no imports — Node builtins are reached
  through process.getBuiltinModule so no type packages or bundler-visible
  dependencies exist), so the copied skin owns every line of its own
  enforcement, and framework-free: the same functions serve the Astro
  component, a plain object from any CMS, or a test.
*/

/** One <track>. `src` is a WebVTT file; used for kind="captions" and
    kind="descriptions" alike. */
export interface VideoTrack {
  /** URL of the .vtt file. Must be root-relative (see assertTrackOrigin). */
  src: string;
  /** BCP 47, defaults to `en`. */
  srclang?: string;
  /** What the track selector shows. Defaults to `English`. */
  label?: string;
  /** Selected on load. The first track is defaulted when nothing says
      otherwise. */
  default?: boolean;
}

/** Frames a build failure so it names the component and prints the fix.
    One line joined with spaces: Astro collapses newlines when reporting a
    prerender failure, so a multi-line message arrives as a run-on either
    way. */
function fail(component: string, subject: string, lines: string[]): never {
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * The accessible-name guard — the audit gap this extraction exists to
 * close: in the source, a video with a `caption` but no `label` built an
 * ANONYMOUS video (the caption is proximate, not programmatically
 * associated), announced as "video" and nothing else. Here the name is
 * mandatory at build. The label renders as visually hidden document text
 * wired with aria-labelledby — text, not aria-label, because document text
 * survives machine translation (conventions §5) — and it also names the
 * demo mode's pause control.
 */
export function assertLabel(component: string, src: string, label: unknown): void {
  if (typeof label !== "string" || label.trim() === "") {
    fail(component, `src: ${src}`, [
      "label is required and cannot be blank: it is the video's accessible name, so without it a screen reader announces an anonymous video — a visible caption sits NEXT to the element and names nothing.",
      'Write a short name for what the video shows ("Sorting animation", "Checkout flow demo") and pass it as label.',
      "If the caption is already short enough to be a name, copy it — the two serve different readers and may repeat.",
    ]);
  }
}

/**
 * Intrinsic pixel dimensions, checked at runtime although the type already
 * requires them, because `width={0}` type-checks and zero is what a
 * half-filled placeholder looks like. With the attributes present the
 * browser derives the aspect ratio and reserves the box before a byte
 * arrives.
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
      fail(component, `src: ${src}`, [
        `${name} is ${String(value)}, which cannot reserve the video's box, so the page will reflow when it loads.`,
        "Pass the real intrinsic pixel dimensions of the file, which ffprobe or QuickTime will tell you.",
      ]);
    }
  }
}

/**
 * A poster frame. Required, not encouraged: without one the element paints
 * as an empty rectangle until the first frame decodes, which with
 * preload="none" is after the reader has already pressed play. The poster
 * is also what makes preload="none" affordable — it is the thing that
 * loads, and the video is not fetched until it is asked for.
 */
export function assertPoster(component: string, src: string, poster: unknown): void {
  if (typeof poster !== "string" || poster.trim() === "") {
    fail(component, `src: ${src}`, [
      "poster is required.",
      'Without one the element paints as an empty rectangle until the first frame decodes, which with preload="none" is after the reader has already pressed play.',
      "Export a frame, put it beside the video, and pass its URL.",
    ]);
  }
}

/** `captions="/a.vtt"` and the full array form become the same thing; also
    normalizes `descriptions`. */
export function normalizeTracks(
  tracks: string | VideoTrack | VideoTrack[] | undefined,
): VideoTrack[] {
  if (!tracks) return [];

  const list = Array.isArray(tracks)
    ? tracks
    : [typeof tracks === "string" ? { src: tracks } : tracks];

  const kept = list.filter((track) => typeof track?.src === "string" && track.src.trim() !== "");

  /*
    The first track is selected unless a later one claims it — and "unless"
    has to be computed, not implied: defaulting index 0 unconditionally
    would render TWO `default` attributes when the author defaults a later
    track, which is nonconforming HTML (at most one default per subtitles/
    captions group), and engines honour the FIRST they meet — silently
    inverting the author's language choice. A caption track nobody switches
    on is a caption track nobody reads, so exactly one track is always
    defaulted: the claimed one, else the first.
  */
  const claimed = kept.some((track) => track.default === true);

  return kept.map((track, index) => ({
    src: track.src,
    srclang: track.srclang ?? "en",
    label: track.label ?? "English",
    default: track.default ?? (index === 0 && !claimed),
  }));
}

/**
 * A text track has to be same-origin, and the reason is a trap rather than
 * a preference: a cross-origin text track is blocked unless the <video>
 * carries `crossorigin`, and `crossorigin` applies to the MEDIA resource as
 * well, so setting it makes the video itself fail unless the CDN also
 * answers with Access-Control-Allow-Origin. The failure modes are therefore
 * "captions silently do not load" or "the video silently does not load",
 * and both are discovered by a reader rather than by a build. A WebVTT file
 * is a few kilobytes of text; root-relative removes CORS from the question
 * entirely while the video stays on the CDN where it belongs.
 */
export function assertTrackOrigin(component: string, src: string, track: string): void {
  if (track.startsWith("/") && !track.startsWith("//")) return;

  fail(component, `src: ${src}`, [
    `the text track ${track} is not root-relative.`,
    "A cross-origin text track is blocked unless the video element carries crossorigin, and crossorigin applies to the video file too, so switching it on breaks playback unless the CDN also answers with Access-Control-Allow-Origin.",
    "Put the .vtt file in public/captions/ and reference it as /captions/name.vtt. It is a few kilobytes of text, and this removes CORS from the question.",
  ]);
}

/**
 * The captions guard — the two legal states, verbatim from the source
 * (the roadmap keeps this absolute): either the video carries captions, or
 * it carries `silent`, which asserts there is no meaningful audio and then
 * owes a text alternative for the picture instead. The kit accepts a
 * transcript slot as that alternative alongside the source's caption and
 * description, because a transcript of a silent video IS its text
 * equivalent (SC 1.2.1).
 */
export function assertCaptions(
  component: string,
  src: string,
  options: {
    tracks: VideoTrack[];
    silent: boolean;
    nonSpeechAudio: boolean;
    caption: string | undefined;
    description: string | undefined;
    hasTranscript: boolean;
  },
): void {
  const { tracks, silent, nonSpeechAudio, caption, description, hasTranscript } = options;

  /*
    THE THIRD STATE, and the gap it closes. `silent` is a claim that the
    FILE has no meaningful audio, and where ffprobe is available the build
    checks it against the file — so a video carrying a music bed, room tone
    or interface sounds cannot use it without the probe catching the lie.
    That left one real case with no legal move: audio that exists and
    carries no speech. Captions for it would be a track saying nothing, and
    `silent` for it would be false.

    `nonSpeechAudio` is that move, and it is a claim of the same kind as
    `silent` and `noAudioDescription`: typed, deliberate, unverifiable, and
    a real defect when it is false. What it does NOT do is end the
    obligation. A deaf viewer still has to be told what the audio is doing,
    or they cannot know whether they are missing anything — so the same
    text alternative the silent path owes is owed here, and the doc asks
    for it to name the audio ("Ambient music, no speech"). The one thing
    this state must never become is a way past the captions rule for a
    video that does have speech.
  */
  if (silent && nonSpeechAudio) {
    fail(component, `src: ${src}`, [
      "silent and nonSpeechAudio were both set, and they claim different things about the same file.",
      "silent says there is no meaningful audio at all; nonSpeechAudio says there IS audio and none of it is speech.",
      "Pick the one that is true of the file: silent for a video with no audio track worth hearing, nonSpeechAudio for music, room tone, or interface sounds.",
    ]);
  }

  if (nonSpeechAudio && tracks.length > 0) {
    fail(component, `src: ${src}`, [
      "nonSpeechAudio and captions were both set.",
      "A caption track is the better answer whenever it can be written: captions carry non-speech sound too, and \"[gentle music]\" tells a deaf viewer more than a claim on the component does.",
      "Drop nonSpeechAudio and keep the captions, or drop the captions if there is genuinely nothing for them to say.",
    ]);
  }

  if (nonSpeechAudio && !caption && !description && !hasTranscript) {
    fail(component, `src: ${src}`, [
      "nonSpeechAudio is set, but the video carries no caption, no description, and no transcript.",
      "The claim says the audio has no speech; it does not say what the audio IS, and a deaf viewer cannot tell the difference between music they are not missing and dialogue they are.",
      'Pass caption="..." naming the audio (a line like "Ambient music, no speech" is enough), or description="..." for a visually hidden one, or fill the transcript slot.',
    ]);
  }

  if (silent && tracks.length > 0) {
    fail(component, `src: ${src}`, [
      "silent and captions were both set, and they contradict each other.",
      "silent claims there is no meaningful audio, so there would be nothing for the caption track to say.",
      "Drop silent if the video has speech, or drop captions if it does not.",
    ]);
  }

  if (!silent && !nonSpeechAudio && tracks.length === 0) {
    fail(component, `src: ${src}`, [
      "this video has no captions and claims neither silent nor nonSpeechAudio.",
      "A video with speech and no caption track is unreadable to a deaf viewer, and it is the requirement that gets skipped precisely because the page looks finished without it.",
      'Pass captions="/path/to/file.vtt" with a real WebVTT track; or silent if the file genuinely has no meaningful audio; or nonSpeechAudio if it has audio with no speech in it (music, room tone, interface sounds).',
      "silent is a claim about the file, not a way past this message: where ffprobe is available the build checks it, and everywhere else a false one ships as a real defect.",
    ]);
  }

  /*
    Silent video is video-only content, and SC 1.2.1 asks for an equivalent
    in text. Requiring it here rather than trusting the surrounding
    paragraph is the same trade the alt-text rule makes: the prose usually
    does describe the demo, and when it does the author has a caption to
    write and writes it.
  */
  if (silent && !caption && !description && !hasTranscript) {
    fail(component, `src: ${src}`, [
      "silent is set, but the video carries no caption, no description, and no transcript.",
      "A video with no audio is video-only content, so the only thing carrying its meaning to a reader who cannot see it is text.",
      'Pass caption="..." for a visible line under the video, description="..." for a visually hidden one wired up with aria-describedby, or fill the transcript slot.',
    ]);
  }
}

/**
 * The audio-description obligation for videos that DO have audio (the
 * roadmap's expansion): important visual information that the audio never
 * mentions is invisible to a blind viewer (SC 1.2.3/1.2.5), and like the
 * captions rule it is skipped precisely because the page looks finished.
 * Three ways to be legal, each typed on purpose:
 *
 *   - descriptions: a <track kind="descriptions"> WebVTT file,
 *   - describedSrc: a second, audio-described cut the reader can switch to,
 *   - noAudioDescription: a claim that the existing audio already conveys
 *     every important visual detail (a talking head, a narrated demo).
 *
 * The claim is a claim, exactly as `silent` is: nothing verifies it, and a
 * false one ships as a real defect someone typed deliberately.
 */
export function assertAudioDescription(
  component: string,
  src: string,
  options: {
    silent: boolean;
    hasDescriptions: boolean;
    describedSrc: string | undefined;
    noAudioDescription: boolean;
  },
): void {
  const { silent, hasDescriptions, describedSrc, noAudioDescription } = options;

  if (silent) {
    /* The obligation does not arise: a silent video's meaning is owed as
       TEXT (assertCaptions), not as narration mixed into audio that does
       not exist. Anything from the AD surface on a silent video is
       contradictory frontmatter that would rot. */
    if (hasDescriptions || describedSrc !== undefined || noAudioDescription) {
      fail(component, `src: ${src}`, [
        "silent was set together with descriptions, describedSrc, or noAudioDescription, and they contradict each other.",
        "Audio description narrates visual detail into a soundtrack; a silent video has none, and its text equivalent is already required as caption, description, or transcript.",
        "Drop the audio-description props, or drop silent if the file does have audio.",
      ]);
    }
    return;
  }

  if (noAudioDescription && (hasDescriptions || describedSrc !== undefined)) {
    fail(component, `src: ${src}`, [
      "noAudioDescription was set together with descriptions or describedSrc, and they contradict each other.",
      "noAudioDescription claims no description is needed; the other props provide one.",
      "Keep the description and drop the claim.",
    ]);
  }

  if (!hasDescriptions && describedSrc === undefined && !noAudioDescription) {
    fail(component, `src: ${src}`, [
      "this video has audio but no audio-description path and no declaration that none is needed.",
      "Visual information the soundtrack never mentions is invisible to a blind viewer (WCAG 1.2.3/1.2.5).",
      'Pass descriptions="/path/to/file.vtt" (a WebVTT kind="descriptions" track), or describedSrc="..." (an audio-described cut the reader can switch to), or set noAudioDescription if the existing audio already conveys every important visual detail — a talking head, a fully narrated demo.',
      "noAudioDescription is a claim about the content, not a way past this message: nothing else verifies it.",
    ]);
  }
}

/**
 * The demo mode, and the combinations it refuses.
 *
 * Demo requires silent, because a demo is muted (every browser blocks
 * anything else from playing unasked) and a muted video with speech in it
 * delivers nothing to anybody — so the mode is only coherent for a file
 * that has no meaningful audio, which is exactly what `silent` asserts.
 *
 * Demo excludes describedSrc for the mirror reason: the described cut
 * exists to be HEARD, and demo mode plays muted in a loop with the native
 * controls removed. Give the described version its own non-demo <Video>.
 */
export function assertDemo(
  component: string,
  src: string,
  options: { demo: boolean; silent: boolean; describedSrc: string | undefined },
): void {
  if (options.demo && !options.silent) {
    fail(component, `src: ${src}`, [
      "demo is set on a video that is not marked silent.",
      "A demo loop plays muted, because browsers block anything else from playing unasked, so any speech in it reaches nobody.",
      "Drop demo and let the reader press play, or add silent if the file really is a soundless interface demo.",
    ]);
  }

  if (options.demo && options.describedSrc !== undefined) {
    fail(component, `src: ${src}`, [
      "demo and describedSrc were both set.",
      "The described cut exists to be heard, and demo mode plays muted in a loop with the native controls removed — the swap would load audio into a player that cannot voice it.",
      "Render the described version as its own non-demo <Video> beside the demo.",
    ]);
  }
}

/* --------------------------------------------------------------------------
   THE SILENT-CLAIM PROBE

   `silent` is self-asserted in the source and verified nowhere — the guard
   message says so honestly. The audit's suggestion, adopted here: probe the
   audio track at build time. Best-effort by design, never a dependency:

     - ffprobe on PATH and the file reachable on disk → a `silent` file
       carrying an audio stream FAILS the build, with the fix printed.
     - ffprobe absent, the src remote, or the file unlocatable → the probe
       skips silently and the claim ships exactly as trusting as before.
     - probe="off" → the documented escape hatch for a track that exists in
       the container but is genuine digital silence (some encoders always
       mux one). The claim then ships unverified, on purpose, visibly.

   Node builtins are reached through process.getBuiltinModule (Node ≥ 22.3;
   the kit's engine floor is 24) so this file keeps zero imports, no type
   packages, and no bundler-visible Node dependency — off Node the accessor
   simply does not exist and the probe skips.
   -------------------------------------------------------------------------- */

interface SpawnSyncResultLike {
  status: number | null;
  stdout?: unknown;
  error?: unknown;
}

interface ChildProcessLike {
  spawnSync?: (
    command: string,
    args: string[],
    options: { encoding: string; timeout: number },
  ) => SpawnSyncResultLike;
}

interface FsLike {
  existsSync?: (path: string) => boolean;
}

interface ProcessLike {
  cwd?: () => string;
  getBuiltinModule?: (id: string) => unknown;
}

export function probeSilentClaim(
  component: string,
  src: string,
  options: {
    silent: boolean;
    probe: "auto" | "off";
    /** Explicit filesystem path to the video file, for layouts the default
        `public/` mapping cannot guess. */
    file?: string | undefined;
  },
): void {
  const { silent, probe, file } = options;

  /* Only a `silent` claim is checkable: captions are their own evidence. */
  if (!silent || probe === "off") return;

  const proc = (globalThis as { process?: ProcessLike }).process;
  const builtin = proc?.getBuiltinModule?.bind(proc);
  if (typeof builtin !== "function" || typeof proc?.cwd !== "function") return;

  const cp = builtin("node:child_process") as ChildProcessLike | undefined;
  const fs = builtin("node:fs") as FsLike | undefined;
  const spawnSync = cp?.spawnSync;
  const existsSync = fs?.existsSync;
  if (typeof spawnSync !== "function" || typeof existsSync !== "function") return;

  /* Locate the file: an explicit `file` option wins; a root-relative src is
     tried against ./public/ (the static-assets convention of Astro and most
     of its neighbours). Remote URLs are skipped — the probe never fetches. */
  let path: string | null = null;
  if (typeof file === "string" && file.trim() !== "") {
    path = file;
  } else if (src.startsWith("/") && !src.startsWith("//")) {
    path = `${proc.cwd()}/public${src}`;
  }
  if (path === null || !existsSync(path)) return;

  let result: SpawnSyncResultLike;
  try {
    result = spawnSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "a",
        "-show_entries",
        "stream=codec_type",
        "-of",
        "csv=p=0",
        path,
      ],
      { encoding: "utf8", timeout: 10_000 },
    );
  } catch {
    return; /* spawn refused entirely — the probe is best-effort */
  }

  /* error is set when ffprobe is not installed (ENOENT); a non-zero status
     means ffprobe could not read the file. Both are probe-infrastructure
     failures, not author failures, so both skip. */
  if (result.error !== undefined || result.status !== 0) return;

  const streams =
    typeof result.stdout === "string"
      ? result.stdout.split("\n").filter((line) => line.trim() !== "")
      : [];

  if (streams.length > 0) {
    fail(component, `src: ${src}`, [
      `silent is set, but ffprobe found ${String(streams.length)} audio stream${streams.length === 1 ? "" : "s"} in ${path}.`,
      "If that track is real speech or sound: drop silent and pass captions instead — the claim was false and this message is the defect being caught.",
      `If the track is genuine digital silence some encoder muxed in: strip it (ffmpeg -i in.mp4 -c copy -an out.mp4 — it costs bytes and defeats this check), or set probe="off" to ship the claim unverified, which is the documented escape hatch.`,
    ]);
  }
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE — the hand-written path

   For pipelines where authors write the video markup by hand because no
   component is available to them (the copy block in
   docs/components/video.md). Call assertVideoMarkup(entry.body, file) from
   the content loader or page template; it throws with a corrective message
   on the first violation and is a no-op on a body with no <video>, so it is
   safe to run over a whole collection.

   WHAT THIS PATH CAN AND CANNOT SEE. Every rule the component enforces from
   its props has a counterpart in the served markup — captions are <track>
   elements, the silent claim is `data-silent` (which Video.astro emits for
   exactly this reason: "it keeps the claim visible in the built page, so a
   later audit can find every video that said it had no audio"), the name is
   a labelled span, the box is width/height, the poster is an attribute —
   with ONE exception, stated here rather than left to be discovered: the
   `noAudioDescription` claim has no served spelling. A description TRACK
   and a described-version LINK are both visible in the markup and are
   accepted here, but a video whose author means "the existing audio already
   describes everything" has no way to type that on this path, so the
   audio-description obligation (assertAudioDescription) is the one rule
   this scan cannot complete. Where audio description is the question, use
   <Video>, which can refuse the omission.

   Counted and read attribute by attribute rather than parsed — the same
   trade every markup guard in the kit makes. The cost is stated plainly:
   this reads tags, not a DOM, so it can tell you a <video> has no caption
   track and cannot tell you the track file has any cues in it.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a post that documents this very markup —
 * the copy block, quoted in a page about the kit — does not fail on its own
 * example. Content is replaced with blank lines rather than deleted so
 * reported line numbers still point at the real line.
 *
 * Indented code blocks are not stripped: catching them properly means
 * tracking list context, and video markup indented four spaces is far more
 * likely a real block that got over-indented than a code sample.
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
 * double, single, and unquoted, which the spec permits. Reading only
 * double-quoted values would misdiagnose a hand-written width='1280' as a
 * MISSING width and print a fix for an attribute that is already there.
 * Returns null when the attribute is absent, "" when it is present and
 * empty.
 */
function attr(tag: string, name: string): string | null {
  const found = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, "i").exec(
    tag,
  );
  return found ? (found[1] ?? found[2] ?? found[3] ?? "") : null;
}

/**
 * A boolean attribute's presence. The leading whitespace requirement is
 * what keeps `data-silent` from answering for `silent` and `data-autoplay`
 * from answering for `autoplay`; the lookahead is what keeps `controls`
 * from matching inside `controlslist`.
 */
function hasFlag(tag: string, name: string): boolean {
  return new RegExp(`\\s${name}(?=[\\s/>=])`, "i").test(tag);
}

/** The class attribute split into exact tokens — never a substring match,
    so a consumer's `blocks-video-note` is somebody else's class rather than
    a miscounted part. */
function classesOf(tag: string): string[] {
  return (attr(tag, "class") ?? "").split(/\s+/).filter(Boolean);
}

/**
 * Whether some element in the document carries this id AND has text in it.
 *
 * An aria-labelledby pointing at nothing is worse than no name at all: the
 * element announces as an anonymous video and the markup reads as though it
 * had been named. The text scan stops at the next tag, which is exactly the
 * shape the copy block uses (a span holding one string) and deliberately
 * conservative — a name assembled out of nested elements is not something
 * this guard claims to measure.
 */
function namedById(source: string, id: string): boolean {
  const opener = new RegExp(`<[^>]*\\bid\\s*=\\s*(?:"${id}"|'${id}'|${id})(?=[\\s/>])[^>]*>`).exec(
    source,
  );
  if (!opener) return false;

  const after = source.slice(opener.index + opener[0].length);
  const text = after.slice(0, after.indexOf("<") === -1 ? 0 : after.indexOf("<"));
  return text.trim() !== "";
}

/**
 * Reads a content body and refuses, on the hand-written path, the mistakes
 * the component refuses on the props path.
 *
 * In `md`, every <video> in the body is checked — not only ones wearing the
 * kit's classes. Captions-or-silent, a name, a reserved box, a poster and
 * "no autoplay" are rules about video, not about this component, and a
 * consumer who hand-wrote a bare <video> in an article is exactly the reader
 * this guard exists for. The kit-specific checks (the root element's class)
 * run only where the markup claims to be a blocks video.
 *
 * In `mdx`, hand-written video markup is refused outright: MDX passes
 * literal HTML through as JSX, so nothing runs the props-path refusals on
 * it, and an MDX file has <Video> available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty
 *               is a no-op, so this can run over a whole collection.
 * @param file   A display path for the message — the file the author should
 *               open, e.g. `src/content/posts/${entry.id}.md`. A guard
 *               message must name the file (conventions §8).
 * @param format `md` checks the hand-written markup; `mdx` refuses it and
 *               points at <Video>.
 */
export function assertVideoMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${String(lineOf(source, index))}`;

  if (format === "mdx") {
    const raw = /<(?:blocks-video|video)\b/.exec(source);
    if (raw) {
      throw new Error(
        [
          `Hand-written video markup is not allowed here (${where(raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that it carries captions, a name, a poster, or its intrinsic dimensions — those refusals only run inside the component.",
          'Use <Video src="..." poster="..." width={0} height={0} label="..." captions="/captions/name.vtt" /> instead.',
          "The hand-written form is for plain `.md` content, which has no components available.",
          "See docs/components/video.md.",
        ].join(" "),
      );
    }
    return;
  }

  /* The root element is what binds the markup to the stylesheet and the
     runtime. Its class is load-bearing beyond looks: video.css restates
     `[hidden]` at that class's specificity (conventions §1.3), so a root
     without it opts out of the guarantee that an author `display` rule can
     never silently defeat `[hidden]`. */
  for (const hit of source.matchAll(/<blocks-video\b[^>]*>/g)) {
    if (classesOf(hit[0]).includes("blocks-video")) continue;

    throw new Error(
      [
        `<blocks-video> has no class="blocks-video" (${where(hit.index)}).`,
        "video.css restates [hidden] at that class's specificity, which is what stops an author display rule from silently defeating it — a root without the class opts out of that guarantee, and the failure is invisible until something that should be hidden is not.",
        'Write <blocks-video class="blocks-video" data-blocks-part="video">, and copy the whole block from docs/components/video.md rather than trimming an existing one.',
      ].join(" "),
    );
  }

  for (const opener of source.matchAll(/<video\b[^>]*>/g)) {
    const tag = opener[0];
    const at = where(opener.index);
    const src = attr(tag, "src") ?? "(no src)";

    /* The element's own subtree, for the checks about its children
       (<track>, and the fallback). A <video> cannot legally contain another
       <video>, so the first closing tag is the right one; an unclosed
       element takes the rest of the body, which fails the caption check
       with the same message it would otherwise. */
    const from = opener.index + tag.length;
    const end = source.indexOf("</video", from);
    const inner = source.slice(from, end === -1 ? source.length : end);

    /* The enclosing kit root, when there is one: the scope the silent
       claim's text equivalent is looked for in. Without a root the whole
       body is the scope, which is the generous reading. */
    const rootStart = source.lastIndexOf("<blocks-video", opener.index);
    const rootEnd = rootStart === -1 ? -1 : source.indexOf("</blocks-video", rootStart);
    const scope =
      rootStart !== -1 && (rootEnd === -1 || rootEnd > opener.index)
        ? source.slice(rootStart, rootEnd === -1 ? source.length : rootEnd)
        : source;

    const refuse: (...lines: string[]) => never = (...lines) => {
      throw new Error([`${at} (video src: ${src}):`, ...lines].join(" "));
    };

    /* A reserved box, for the same reason the component requires it: with
       the attributes present the browser derives the aspect ratio and holds
       the space before a byte arrives. */
    for (const name of ["width", "height"] as const) {
      const raw = attr(tag, name);
      if (raw === null) {
        refuse(
          `this <video> has no ${name} attribute, so it cannot reserve its box and the page will reflow when the file loads.`,
          `Add ${name}="..." with the real intrinsic pixel size, which ffprobe or QuickTime will tell you.`,
        );
      }
      const value = Number(raw);
      if (!Number.isInteger(value) || value <= 0) {
        refuse(`${name}="${raw}" is not a positive whole number of pixels.`);
      }
    }

    const poster = attr(tag, "poster");
    if (poster === null || poster.trim() === "") {
      refuse(
        "this <video> has no poster.",
        'Without one the element paints as an empty rectangle until the first frame decodes, which with preload="none" is after the reader has already pressed play.',
        'Export a frame, put it beside the video, and add poster="/media/name-poster.jpg".',
      );
    }

    if (hasFlag(tag, "autoplay")) {
      refuse(
        "this <video> carries autoplay.",
        "The component never emits it in any branch: autoplay moves a picture at a reader whose motion preference was never consulted, and the runtime can only strip it after the video has already moved.",
        "Delete the attribute. For a short muted interface loop, use the demo mode — it opts in from script, after reading prefers-reduced-motion live.",
      );
    }

    if (!hasFlag(tag, "controls")) {
      refuse(
        "this <video> has no controls attribute, so nobody can play, pause, or seek it without JavaScript.",
        "The served markup is a paused video with the platform's own controls; the runtime removes them only in demo mode, and only after its replacement pause control is wired.",
        "Add controls.",
      );
    }

    /* The name. Document text referenced by aria-labelledby, never
       aria-label: text survives machine translation and composes into the
       accessible name (conventions §5, AGENTS.md non-negotiable 7). */
    const labelledBy = attr(tag, "aria-labelledby");
    if (labelledBy === null || labelledBy.trim() === "") {
      if (attr(tag, "aria-label") !== null) {
        refuse(
          "this <video> is named with aria-label.",
          "The kit names media with visually hidden document text referenced by aria-labelledby, because text survives machine translation and an aria-label does not — and the same span names the demo control when there is one.",
          'Replace it with <span class="blocks-visually-hidden blocks-video__label" id="my-video-label">The name</span> before the element, and aria-labelledby="my-video-label" on it.',
        );
      }
      refuse(
        "this <video> has no accessible name, so a screen reader announces an anonymous video.",
        "A visible caption sits NEXT to the element and names nothing.",
        'Add <span class="blocks-visually-hidden blocks-video__label" id="my-video-label">What the video shows</span> inside the figure and aria-labelledby="my-video-label" on the <video>.',
      );
    }
    for (const id of labelledBy.trim().split(/\s+/)) {
      if (namedById(source, id)) continue;
      refuse(
        `aria-labelledby points at id="${id}", and nothing in this file carries that id with text in it.`,
        "A name pointing at nothing announces as an anonymous video while the markup reads as though it had been named.",
        "Fix the id, or write the label span the copy block shows.",
      );
    }

    /* THE RULE THAT IS THE PRODUCT, on the path that has no props: a real
       caption track, or the served silent claim — never both, never
       neither. */
    const captionTracks = [...inner.matchAll(/<track\b[^>]*>/g)].filter(
      (track) => (attr(track[0], "kind") ?? "subtitles").toLowerCase() === "captions",
    );
    const silent = hasFlag(tag, "data-silent") || attr(tag, "data-silent") !== null;
    /* The third state's served spelling, for the same reason data-silent has
       one: the claim stays visible in the built page, so a later audit can
       find every video that said its audio carries no speech. */
    const nonSpeech =
      hasFlag(tag, "data-non-speech-audio") || attr(tag, "data-non-speech-audio") !== null;





    if (silent && nonSpeech) {
      refuse(
        "this <video> carries both data-silent and data-non-speech-audio, and they claim different things about the same file.",
        "data-silent says there is no meaningful audio at all; data-non-speech-audio says there IS audio and none of it is speech.",
        "Keep whichever is true of the file.",
      );
    }

    if (nonSpeech && captionTracks.length > 0) {
      refuse(
        "this <video> carries both data-non-speech-audio and a caption track.",
        'A caption track is the better answer whenever one can be written: captions carry non-speech sound too, and "[gentle music]" tells a deaf viewer more than an attribute does.',
        "Drop data-non-speech-audio and keep the track, or drop the track if there is genuinely nothing for it to say.",
      );
    }

    if (silent && captionTracks.length > 0) {
      refuse(
        "this <video> carries both data-silent and a caption track, and they contradict each other.",
        "data-silent claims there is no meaningful audio, so there would be nothing for the caption track to say.",
        "Drop data-silent if the video has speech, or drop the caption track if it does not.",
      );
    }

    if (!silent && !nonSpeech && captionTracks.length === 0) {
      refuse(
        'this <video> has no <track kind="captions"> and claims neither data-silent nor data-non-speech-audio.',
        "A video with speech and no caption track is unreadable to a deaf viewer, and it is the requirement that gets skipped precisely because the page looks finished without it.",
        '<track kind="captions" src="/captions/name.vtt" srclang="en" label="English" default /> — or, if the file genuinely has no meaningful audio, data-silent on the <video> plus a text equivalent; or data-non-speech-audio if it has audio with no speech in it (music, room tone, interface sounds), also plus a text equivalent naming the audio.',
        "data-silent is a claim about the file, not a way past this message: on the component path the build probes it with ffprobe, and here nothing does.",
      );
    }

    /* Text tracks stay same-origin, and the reason is a trap rather than a
       preference: a cross-origin track is blocked unless the <video>
       carries crossorigin, and crossorigin applies to the MEDIA resource
       too, so switching it on breaks playback unless the CDN also answers
       with Access-Control-Allow-Origin. */
    for (const track of inner.matchAll(/<track\b[^>]*>/g)) {
      const trackSrc = attr(track[0], "src");
      if (trackSrc === null || trackSrc.trim() === "") {
        refuse(
          "a <track> in this video has no src.",
          'Point it at the WebVTT file: src="/captions/name.vtt".',
        );
      }
      if (trackSrc.startsWith("/") && !trackSrc.startsWith("//")) continue;

      refuse(
        `the text track ${trackSrc} is not root-relative.`,
        "A cross-origin text track is blocked unless the video element carries crossorigin, and crossorigin applies to the video file too, so switching it on breaks playback unless the CDN also answers with Access-Control-Allow-Origin.",
        "Put the .vtt file in public/captions/ and reference it as /captions/name.vtt. It is a few kilobytes of text, and this removes CORS from the question.",
      );
    }

    /* Silent video is video-only content, and SC 1.2.1 asks for an
       equivalent in text. Three served spellings, matching the component's
       three props: a visible caption, a hidden description wired with
       aria-describedby, or a transcript. */
    if (silent) {
      const describedBy = attr(tag, "aria-describedby");
      const hasDescription =
        describedBy !== null &&
        describedBy.trim() !== "" &&
        describedBy
          .trim()
          .split(/\s+/)
          .every((id) => namedById(source, id));
      const hasCaption = /class\s*=\s*["'][^"']*\bblocks-video__caption\b/.test(scope);
      const hasTranscript = /class\s*=\s*["'][^"']*\bblocks-video__transcript\b/.test(scope);

      if (!hasCaption && !hasDescription && !hasTranscript) {
        refuse(
          "this <video> claims data-silent, but carries no caption, no description, and no transcript.",
          "A video with no audio is video-only content, so the only thing carrying its meaning to a reader who cannot see it is text.",
          'Add <figcaption class="blocks-video__caption" data-blocks-part="video-caption">…</figcaption> for a visible line, or a visually hidden <p> wired with aria-describedby, or the transcript <details class="blocks-video__transcript">.',
        );
      }
    }
  }
}
