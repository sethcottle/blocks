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

  const kept = list.filter(
    (track) => typeof track?.src === "string" && track.src.trim() !== "",
  );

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
    caption: string | undefined;
    description: string | undefined;
    hasTranscript: boolean;
  },
): void {
  const { tracks, silent, caption, description, hasTranscript } = options;

  if (silent && tracks.length > 0) {
    fail(component, `src: ${src}`, [
      "silent and captions were both set, and they contradict each other.",
      "silent claims there is no meaningful audio, so there would be nothing for the caption track to say.",
      "Drop silent if the video has speech, or drop captions if it does not.",
    ]);
  }

  if (!silent && tracks.length === 0) {
    fail(component, `src: ${src}`, [
      "this video has no captions and does not claim to be silent.",
      "A video with speech and no caption track is unreadable to a deaf viewer, and it is the requirement that gets skipped precisely because the page looks finished without it.",
      'Pass captions="/path/to/file.vtt" with a real WebVTT track, or pass silent if the file genuinely has no meaningful audio.',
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
