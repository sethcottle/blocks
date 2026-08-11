/*
  The rules every consent facade has to satisfy, generalized from the source
  system's media-guards.ts and figma-guards.ts into the kit's guard shape:
  accessibility and privacy invariants are BUILD ERRORS with corrective
  messages, not lint warnings (conventions §8), because every one of these
  mistakes renders a page that looks completely fine in a diff and in
  review.

  WHAT IS BEING GUARANTEED, and why each one fails the build:

  - THE FRAME CARRIES A TITLE NAMING THE CONTENT. An iframe's `title` is the
    only accessible name a frame ever gets, and an unnamed frame is
    announced as "frame". It doubles as the name of the control that builds
    it, so a page with three embeds does not offer three controls called
    "Open" — which is also why a title that merely names the MEDIUM
    ("YouTube", "Figma") is refused: it is the name every frame on the page
    would share.

  - THE POSTER IS SELF-HOSTED, per adapter. A poster served by the provider
    is a request to the provider on page load — the one thing the facade
    exists to prevent (none of the payload, all of the disclosure). Each
    adapter names the hosts it refuses; the generic adapter refuses the
    embed URL's own origin, derived rather than listed.

  - INTRINSIC DIMENSIONS, so the poster's box is reserved before a byte
    arrives and the page does not reflow when it decodes.

  - THE EMBED URL IS DERIVED AT BUILD from a PARSED URL (adapters.ts) — the
    derivation failures are corrective build errors too, and the runtime
    never constructs a third-party URL from author input.

  - A PROP THAT DOES NOTHING FAILS THE BUILD (assertProviderProps): `start`
    on a Figma embed or `embedHost` on a YouTube one would silently vanish,
    and an author who typed it meant something by it.

  Deliberately importing only the adapter table from ./adapters (same
  copied folder — the skin owns every line of its own enforcement), and
  framework-free: the same functions serve the Astro component, a plain
  object from any CMS, or a test.
*/

import type { EmbedAdapter, EmbedProvider } from "./adapters";
import { EMBED_ADAPTERS, isEmbedProvider } from "./adapters";

/** Frames a build failure so it names the component, the provider, and the
    offending value. One line joined with spaces: Astro collapses newlines
    when reporting a prerender failure, so a multi-line message arrives as
    a run-on either way (same shape as every kit guard). */
function fail(provider: string, subject: string, lines: string[]): never {
  throw new Error([`<Embed provider="${provider}"> (${subject}):`, ...lines].join(" "));
}

/**
 * The provider prop itself. Anything outside the adapter table would
 * otherwise be an undefined lookup at render — this turns the typo into a
 * message that lists what exists.
 */
export function assertProvider(provider: string): asserts provider is EmbedProvider {
  if (isEmbedProvider(provider)) return;
  fail(provider, `provider="${provider}"`, [
    "there is no adapter by that name.",
    `The adapters are ${Object.keys(EMBED_ADAPTERS).join(", ")}.`,
    'Use "iframe" for a provider the kit does not ship an adapter for — the doc\'s app-in-an-iframe recipe covers it.',
  ]);
}

/**
 * The frame's title, which is the only accessible name it will ever have —
 * and the name of the control that builds it.
 *
 * Worded to name the CONTENT rather than the medium: "Hangar compose flow"
 * is a title, "Figma prototype" is the thing every frame on the page would
 * be called. A title that IS the provider's name is the purest form of that
 * mistake, so it is refused outright.
 */
export function assertEmbedTitle(
  provider: string,
  url: string,
  title: unknown,
  providerName: string,
): void {
  if (typeof title !== "string" || title.trim() === "") {
    fail(provider, url, [
      "title is required.",
      'It becomes the iframe title, which is the only accessible name a frame ever gets, and it is what the control says instead of "Open".',
      'Name the content: title="Compose flow, third revision".',
    ]);
  }

  if (providerName !== "" && title.trim().toLowerCase() === providerName.toLowerCase()) {
    fail(provider, url, [
      `title="${title}" names the medium, not the content.`,
      "Every frame from this provider would carry the same name, and a reader listing the page's frames would hear it three times.",
      `Name the thing in the frame: title="Compose flow, third revision", not title="${providerName}".`,
    ]);
  }
}

/**
 * A poster frame, self-hosted, with NO provider-hosted escape hatch.
 *
 * Required, because without one the component is a labelled grey box, and
 * the reader is being asked to load a third-party application on the
 * strength of a caption. Self-hosted, because the whole point of the facade
 * is that nothing is requested from the provider until the reader asks —
 * a thumbnail from the provider's CDN is that request, made on page load.
 *
 * `refusedHosts` carries the derived embed/link hostnames so the generic
 * adapter (and, as a belt for the named ones, every adapter) refuses a
 * poster served by the very origin the facade is fencing off.
 */
export function assertEmbedPoster(
  provider: string,
  url: string,
  poster: unknown,
  adapter: Pick<EmbedAdapter, "posterRefused">,
  providerName: string,
  refusedHosts: string[],
): void {
  if (typeof poster !== "string" || poster.trim() === "") {
    fail(provider, url, [
      "poster is required.",
      "Without one the component is a labelled grey box until it is pressed, and the reader is being asked to load a third-party frame on the strength of a caption.",
      "Export or screenshot a still, host it yourself beside your other images, and pass its URL.",
    ]);
  }

  const value = poster.trim();

  /* Root-relative is self-hosted by construction. A protocol-relative URL
     (//host/…) is absolute and falls through to the host check. */
  if (value.startsWith("/") && !value.startsWith("//")) return;

  let host: string;
  try {
    /* The base only matters for relative values; a relative poster is
       same-origin and passes. The .invalid TLD is reserved (RFC 2606), so
       a real URL can never collide with the sentinel. */
    const parsed = new URL(value, "https://relative.invalid");
    if (parsed.hostname === "relative.invalid") return;
    host = parsed.hostname.toLowerCase();
  } catch {
    fail(provider, value, [
      "poster is not a usable URL or path.",
      "Pass a root-relative path (/images/poster.jpg) or a full https URL on a host you control.",
    ]);
  }

  const name = providerName === "" ? "the embedded origin" : providerName;

  const refusedByAdapter = adapter.posterRefused !== null && adapter.posterRefused.test(host);
  const refusedByDerived = refusedHosts.some(
    (candidate) => host === candidate || host.endsWith(`.${candidate}`),
  );

  if (refusedByAdapter || refusedByDerived) {
    fail(provider, value, [
      `poster points at ${host}, which is ${name}.`,
      `Loading it would make a request to ${name} on page load, which is the one thing the facade exists to prevent.`,
      "Save the image, host it yourself, and pass that URL instead.",
    ]);
  }
}

/**
 * Intrinsic pixel dimensions, checked at runtime although the type already
 * requires them, because `width={0}` type-checks and zero is what a
 * half-filled placeholder looks like (the same wording as every kit
 * dimensions guard: an author who has met one has met all of them).
 */
export function assertDimensions(
  provider: string,
  poster: string,
  width: unknown,
  height: unknown,
): void {
  for (const [name, value] of [
    ["width", width],
    ["height", height],
  ] as const) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      fail(provider, poster, [
        `${name} is ${String(value)}, which cannot reserve the poster's box, so the page will reflow when it loads.`,
        "Pass the real intrinsic pixel dimensions of the poster file.",
      ]);
    }
  }
}

/** Start offset: plain non-negative seconds. The "1h2m3s" form is a URL
    convention, not a number — the adapter reads it from a pasted URL, but
    the prop is arithmetic. */
export function assertStart(provider: string, start: unknown): void {
  if (start === undefined) return;
  if (typeof start !== "number" || !Number.isFinite(start) || start < 0) {
    fail(provider, `start={${String(start)}}`, [
      "start must be a non-negative number of seconds.",
      'Pass plain seconds (start={90}), not a "1m30s" string.',
    ]);
  }
}

/*
  Which optional props each adapter consumes. A prop outside its row would
  silently do nothing — and an author who typed `start` on a Figma embed or
  `embedHost` on a YouTube one meant something by it, so the mismatch is a
  build error that says where the prop does work.
*/
const PROP_SUPPORT: Record<string, readonly EmbedProvider[]> = {
  start: ["youtube", "vimeo"],
  embedUrl: ["maps", "iframe"],
  embedHost: ["figma"],
  providerName: ["iframe"],
  frameAllow: ["iframe"],
};

export function assertProviderProps(
  provider: EmbedProvider,
  props: {
    start?: number | undefined;
    embedUrl?: string | undefined;
    embedHost?: string | undefined;
    providerName?: string | undefined;
    frameAllow?: string | undefined;
  },
): void {
  for (const [name, providers] of Object.entries(PROP_SUPPORT)) {
    const value = (props as Record<string, unknown>)[name];
    if (value === undefined) continue;
    if (!providers.includes(provider)) {
      fail(provider, `${name}=${JSON.stringify(value)}`, [
        `${name} is not a ${provider} prop and would silently do nothing.`,
        `It applies to ${providers.map((one) => `provider="${one}"`).join(" and ")}.`,
        "Drop it here, or switch provider if the other adapter is what you meant.",
      ]);
    }
  }

  /* The generic adapter's display name is load-bearing: it fills every
     {provider} slot in the served consent copy, and an empty one renders
     "Hosted by ." — a disclosure that discloses nothing. */
  if (provider === "iframe") {
    const name = props.providerName;
    if (typeof name !== "string" || name.trim() === "") {
      fail(provider, 'providerName=""', [
        "providerName is required for the generic adapter.",
        'It fills every {provider} placeholder in the served consent copy — "Hosted by {provider}…" — so without it the disclosure discloses nothing.',
        'Name who actually serves the frame: providerName="Storybook", providerName="CodeSandbox".',
      ]);
    }
  }
}

/**
 * `"16 / 9"`, `"16:9"`, or a bare `"1"`, re-emitted as a CSS ratio.
 *
 * Every value is parsed as a number and rebuilt, because a custom property
 * is substituted into a declaration as raw tokens, which makes an
 * unvalidated one a real injection point (the source system's parseAspect,
 * with this component's name in the failure).
 */
export function parseAspect(provider: string, aspect: string): string {
  const parts = aspect
    .trim()
    .split(/[\s/:]+/)
    .filter(Boolean)
    .map(Number);

  const usable =
    (parts.length === 1 || parts.length === 2) &&
    parts.every((value) => Number.isFinite(value) && value > 0);

  if (!usable) {
    fail(provider, `aspect="${aspect}"`, ['this is not a ratio. Write "16 / 9", "4 / 3", or "1".']);
  }

  return parts.join(" / ");
}
