/*
  The per-provider adapters behind <Embed> — DATA plus build-time URL
  derivation, deliberately not per-provider behaviours. One runtime
  (@blocks-md/core/behaviors/embed) serves every provider; what varies per
  provider is exactly what sits in this table: the display name, the served
  control's shape, the frame's permissions, the consent copy, the poster
  hosts the guard refuses, and the function that turns the author's link
  into the frame's URL.

  EVERY EMBED URL IS DERIVED HERE, AT BUILD, FROM A PARSED URL — the runtime
  never constructs a third-party URL out of author input; it reads a string
  that was validated here (the source system's toFigmaEmbedSrc discipline,
  generalized). Every part is taken from `new URL()` rather than by string
  surgery, so a link that is not actually the provider's cannot survive by
  looking enough like it, and an unusable link fails the BUILD with a
  corrective message rather than producing a frame that loads nothing.

  THE CONTROL SHAPE IS ADAPTER API, and the asymmetry is the load-bearing
  part (carried from the source, where it is argued at length):

  - FORM where the destination tolerates it. YouTube's watch endpoint
    rebuilds its query from the form's hidden inputs, so a <form
    action="https://www.youtube.com/watch" method="get"> navigates to the
    right video before the runtime loads, with scripting off, and on bundle
    failure — a real control, not a dead button waiting for JavaScript.
  - LINK where query params must survive. A GET form REPLACES the query
    string, and a Figma prototype keeps everything that makes it the right
    prototype in its query (`node-id` is the starting frame,
    `starting-point-node-id` is the flow) — a form would silently open the
    file at its first frame. The same holds for a Vimeo unlisted hash, a
    CodePen path, and a Maps embed's opaque `pb` parameter. So those
    controls are the link they were always going to degrade into, opening
    the destination in a new tab (a prototype replacing the article the
    reader was in the middle of is not what pressing it should do).

  FIGMA IS THE REFERENCE APPLICATION-CLASS ADAPTER: an application in an
  iframe that captures Tab and the arrow keys once focus is inside it. Its
  keyboard-trap mitigation is the runtime's DEFAULT for every provider (see
  the behaviour header); what remains adapter-specific here is only the
  derivation and the sharper disclosure wording. The generic `iframe`
  adapter is the same pattern with the author as the provider — the
  documented "app-in-an-iframe" recipe (Storybook, CodeSandbox) made
  concrete.

  The Figma attribution string (`embed-host`) is CONFIG — an `embedHost`
  prop — not a constant: the source hardcoded its own site name, and a kit
  cannot (audit: figma-guards.ts:47).
*/

import type { EmbedStrings } from "@blocks-md/core/behaviors/embed";

/* --------------------------------------------------------------------------
   SHAPES
   -------------------------------------------------------------------------- */

export type EmbedProvider = "youtube" | "vimeo" | "loom" | "codepen" | "maps" | "figma" | "iframe";

/** A served control that degrades to a GET of the real destination. */
export interface EmbedControlForm {
  kind: "form";
  action: string;
  /** Hidden inputs; the destination rebuilds its query from these. */
  params: Record<string, string>;
}

/** A served control that IS the real destination's link. */
export interface EmbedControlLink {
  kind: "link";
  href: string;
}

export type EmbedControl = EmbedControlForm | EmbedControlLink;

/** Everything the build derives once and the runtime only reads. */
export interface DerivedEmbed {
  /** The frame's URL — the only thing the runtime ever points a frame at. */
  embedSrc: string;
  /** The escape-hatch link's target: the real destination, in a new tab. */
  linkHref: string;
  /** The served activation control (form-GET vs link is adapter API). */
  control: EmbedControl;
}

/** The author-facing inputs an adapter may consume. Which optional ones a
    given provider ACCEPTS is guarded in guards.ts (assertProviderProps),
    so a prop that silently did nothing fails the build instead. */
export interface EmbedInput {
  /** The share/watch link — the real destination. Required everywhere. */
  url: string;
  /** maps + iframe only: the frame URL, where it cannot be derived. */
  embedUrl?: string;
  /** youtube + vimeo only: start playback this many seconds in. */
  start?: number;
  /** figma only: the embed attribution string Figma asks embedders for. */
  embedHost?: string;
}

export interface EmbedAdapter {
  provider: EmbedProvider;
  /** Display name, filled into every {provider} placeholder. (The generic
      iframe adapter takes it from the required providerName prop instead.) */
  providerName: string;
  /** Which glyph the served control shows: a play triangle for media
      players, an open-in-frame arrow for applications. */
  glyph: "play" | "open";
  /** The frame's permissions-policy `allow` attribute. Everything not
      listed is denied; the runtime adds the legacy allowfullscreen
      attribute when the token appears here. */
  allow: string;
  /** Provider-flavoured consent copy, layered UNDER the author's strings
      by mergeEmbedStrings (the neutral English defaults live in core). */
  strings: Partial<EmbedStrings>;
  /** Poster hosts refused by the build guard, tested against the parsed
      hostname: a poster served by the provider is a request to the
      provider on page load — the one thing the facade exists to prevent.
      null for the generic adapter (guards derive the refusal from the
      embed URL's own host instead). */
  posterRefused: RegExp | null;
  /** Derives the frame URL and the served control from parsed input.
      Throws a corrective build error for anything unusable. */
  derive: (input: EmbedInput) => DerivedEmbed;
}

/* --------------------------------------------------------------------------
   FAILURE FRAMING
   -------------------------------------------------------------------------- */

/** Frames a build failure so it names the component, the provider, and the
    offending value. One line joined with spaces: Astro collapses newlines
    when reporting a prerender failure, so a multi-line message arrives as
    a run-on either way (same shape as every kit guard). */
function fail(provider: string, subject: string, lines: string[]): never {
  throw new Error([`<Embed provider="${provider}"> (${subject}):`, ...lines].join(" "));
}

function parseHttps(provider: string, raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return fail(provider, raw, [
      "this is not a URL.",
      "Paste the whole link, starting with https://.",
    ]);
  }
  if (parsed.protocol !== "https:") {
    fail(provider, raw, [
      "the URL is not https.",
      "Every provider here serves its embed view over https and the frame will not load otherwise.",
    ]);
  }
  return parsed;
}

function segmentsOf(parsed: URL): string[] {
  return parsed.pathname.split("/").filter(Boolean);
}

/* --------------------------------------------------------------------------
   YOUTUBE — the form-control adapter (media class)
   -------------------------------------------------------------------------- */

const YOUTUBE_ID = /^[\w-]{11}$/;

function youTubeId(raw: string): string | null {
  if (YOUTUBE_ID.test(raw)) return raw;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^(?:www|m|music)\./, "");

  if (host === "youtu.be") {
    const id = segmentsOf(parsed)[0] ?? "";
    return YOUTUBE_ID.test(id) ? id : null;
  }

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const segments = segmentsOf(parsed);
    const first = segments[0] ?? "";
    if (first === "watch") {
      const id = parsed.searchParams.get("v") ?? "";
      return YOUTUBE_ID.test(id) ? id : null;
    }
    if (first === "embed" || first === "shorts" || first === "live" || first === "v") {
      const id = segments[1] ?? "";
      return YOUTUBE_ID.test(id) ? id : null;
    }
  }

  return null;
}

function deriveYouTube(input: EmbedInput): DerivedEmbed {
  const raw = input.url.trim();
  const id = youTubeId(raw);

  if (id === null) {
    fail("youtube", raw, [
      "this is not a YouTube video URL or an 11 character video id.",
      "Pass the watch URL (https://www.youtube.com/watch?v=…), a youtu.be link, a Shorts link, or the bare id — the 11 character string after v=.",
    ]);
  }

  /* start: the explicit prop wins; a plain-seconds t= in the pasted URL is
     honoured so a "copy at current time" link starts where it said it
     would. (The "1h2m3s" form is not parsed — the guard already required
     `start` to be plain seconds.) */
  let start = input.start;
  if (start === undefined && !YOUTUBE_ID.test(raw)) {
    const t = new URL(raw).searchParams.get("t") ?? "";
    if (/^\d+s?$/.test(t)) start = Number.parseInt(t, 10);
  }
  const startSeconds = start !== undefined && start > 0 ? Math.floor(start) : undefined;

  /* nocookie: serves the player without setting Google's tracking cookies
     until playback actually begins — it narrows what the request does, not
     who is asked or when, which is why the request still waits for the
     press. autoplay=1 is the only autoplay in the kit, and it is the
     direct result of a press: setting it any earlier would be the thing
     this component exists to avoid. */
  const params = new URLSearchParams({ autoplay: "1", rel: "0", playsinline: "1" });
  if (startSeconds !== undefined) params.set("start", String(startSeconds));

  const watch = new URL("https://www.youtube.com/watch");
  watch.searchParams.set("v", id);
  if (startSeconds !== undefined) watch.searchParams.set("t", `${startSeconds}s`);

  const formParams: Record<string, string> = { v: id };
  if (startSeconds !== undefined) formParams.t = String(startSeconds);

  return {
    embedSrc: `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`,
    linkHref: watch.toString(),
    /* The watch endpoint rebuilds its query from these hidden inputs, so
       the served control is a real form that navigates to the video before
       any script runs — the reason this adapter is the form-shaped one. */
    control: { kind: "form", action: "https://www.youtube.com/watch", params: formParams },
  };
}

/* --------------------------------------------------------------------------
   VIMEO — link control (media class)
   -------------------------------------------------------------------------- */

function deriveVimeo(input: EmbedInput): DerivedEmbed {
  const raw = input.url.trim();
  const parsed = parseHttps("vimeo", raw);
  const host = parsed.hostname.toLowerCase();

  if (host === "player.vimeo.com") {
    fail("vimeo", raw, [
      "this is already a player URL.",
      "Pass the video's page link on vimeo.com and the embed URL is derived from it.",
    ]);
  }

  if (host !== "vimeo.com" && host !== "www.vimeo.com") {
    fail("vimeo", raw, [
      `the host is ${parsed.hostname}, which is not Vimeo.`,
      "This adapter builds a frame pointing at player.vimeo.com, so it only accepts a vimeo.com video link.",
    ]);
  }

  const segments = segmentsOf(parsed);
  const idIndex = segments.findIndex((segment) => /^\d+$/.test(segment));
  const id = idIndex === -1 ? undefined : segments[idIndex];

  if (id === undefined) {
    fail("vimeo", raw, [
      "no numeric video id in the path.",
      "A Vimeo video link looks like https://vimeo.com/123456789 — paste the link from the video's page or its Share dialog.",
    ]);
  }

  /* An unlisted video's share link carries a hash segment after the id;
     the player wants it as ?h=. Dropping it would build a frame that loads
     a privacy error instead of the video. */
  const next = segments[idIndex + 1];
  const unlistedHash = next !== undefined && /^[0-9a-f]+$/i.test(next) ? next : undefined;

  const startSeconds =
    input.start !== undefined && input.start > 0 ? Math.floor(input.start) : undefined;

  /* dnt=1 is Vimeo's own Do-Not-Track switch: the player skips its session
     tracking and analytics cookies. On by default here because the whole
     component is a privacy feature; an author who wants Vimeo analytics is
     outside what this facade promises readers. */
  const player = new URL(`https://player.vimeo.com/video/${id}`);
  player.searchParams.set("autoplay", "1");
  player.searchParams.set("dnt", "1");
  if (unlistedHash !== undefined) player.searchParams.set("h", unlistedHash);
  if (startSeconds !== undefined) player.hash = `t=${startSeconds}s`;

  let linkHref = `https://vimeo.com/${id}`;
  if (unlistedHash !== undefined) linkHref += `/${unlistedHash}`;
  if (startSeconds !== undefined) linkHref += `#t=${startSeconds}s`;

  return {
    embedSrc: player.toString(),
    linkHref,
    /* A link, not a form: the unlisted hash lives in the PATH and a GET
       form rebuilds only the query — the same argument as Figma's node-id. */
    control: { kind: "link", href: linkHref },
  };
}

/* --------------------------------------------------------------------------
   LOOM — link control (media class)
   -------------------------------------------------------------------------- */

function deriveLoom(input: EmbedInput): DerivedEmbed {
  const raw = input.url.trim();
  const parsed = parseHttps("loom", raw);
  const host = parsed.hostname.toLowerCase();

  if (host !== "loom.com" && host !== "www.loom.com") {
    fail("loom", raw, [
      `the host is ${parsed.hostname}, which is not Loom.`,
      "This adapter builds a frame pointing at www.loom.com/embed/…, so it only accepts a loom.com share link.",
    ]);
  }

  const segments = segmentsOf(parsed);
  const kind = segments[0] ?? "";
  const id = segments[1] ?? "";

  if (kind === "embed") {
    fail("loom", raw, [
      "this is already an embed URL.",
      "Pass the share link (https://www.loom.com/share/…) from Loom's Share dialog, and the embed URL is derived from it.",
    ]);
  }

  if (kind !== "share" || !/^[\w-]{8,}$/.test(id)) {
    fail("loom", raw, [
      "this is not a Loom share link.",
      "It looks like https://www.loom.com/share/{id} — copy it from the video's Share dialog.",
    ]);
  }

  /* The sid query parameter is Loom's share-session token; some workspaces
     require it for playback, so it is carried across to both URLs rather
     than stripped. */
  const sid = parsed.searchParams.get("sid");

  const embed = new URL(`https://www.loom.com/embed/${id}`);
  if (sid !== null && sid !== "") embed.searchParams.set("sid", sid);

  const share = new URL(`https://www.loom.com/share/${id}`);
  if (sid !== null && sid !== "") share.searchParams.set("sid", sid);

  return {
    embedSrc: embed.toString(),
    linkHref: share.toString(),
    control: { kind: "link", href: share.toString() },
  };
}

/* --------------------------------------------------------------------------
   CODEPEN — link control (application class: an editor in a frame)
   -------------------------------------------------------------------------- */

const CODEPEN_KINDS = new Set(["pen", "full", "details", "embed", "live"]);

function deriveCodePen(input: EmbedInput): DerivedEmbed {
  const raw = input.url.trim();
  const parsed = parseHttps("codepen", raw);
  const host = parsed.hostname.toLowerCase();

  if (host !== "codepen.io" && host !== "www.codepen.io") {
    fail("codepen", raw, [
      `the host is ${parsed.hostname}, which is not CodePen.`,
      "This adapter only accepts a codepen.io pen link.",
    ]);
  }

  const segments = segmentsOf(parsed);
  const user = segments[0];
  const kind = segments[1] ?? "";
  const slug = segments[2];

  if (user === undefined || slug === undefined || !CODEPEN_KINDS.has(kind)) {
    fail("codepen", raw, [
      "this is not a pen URL.",
      "It looks like https://codepen.io/{user}/pen/{slug} — the /full/, /details/, and /embed/ variants are accepted and normalized.",
    ]);
  }

  /* default-tab=result: the served poster promised a result, so the frame
     opens on one. The pen's code panes are one click away inside the
     frame, and the escape link opens the full editor. */
  return {
    embedSrc: `https://codepen.io/${user}/embed/${slug}?default-tab=result`,
    linkHref: `https://codepen.io/${user}/pen/${slug}`,
    control: { kind: "link", href: `https://codepen.io/${user}/pen/${slug}` },
  };
}

/* --------------------------------------------------------------------------
   MAPS — link control (application class), and the one adapter that takes
   TWO URLs, both from Google's own Share dialog.

   A Maps embed URL cannot be derived from a share link: the embed's `pb`
   parameter is an opaque protobuf blob only Google can produce, and the
   keyed Embed API alternative would bake a consumer's API key into a kit.
   So the author passes exactly what the Share dialog hands out — "Send a
   link" as `url` (the real destination) and the iframe src from "Embed a
   map" as `embedUrl` — and both are parsed and host-checked here.
   -------------------------------------------------------------------------- */

function deriveMaps(input: EmbedInput): DerivedEmbed {
  const raw = input.url.trim();
  const link = parseHttps("maps", raw);
  const linkHost = link.hostname.toLowerCase();

  const linkOk =
    linkHost === "maps.app.goo.gl" ||
    linkHost === "goo.gl" ||
    linkHost === "maps.google.com" ||
    ((linkHost === "google.com" || linkHost === "www.google.com") &&
      link.pathname.startsWith("/maps"));

  if (!linkOk) {
    fail("maps", raw, [
      `the host is ${link.hostname}, which is not Google Maps.`,
      'Pass the Share dialog\'s "Send a link" URL (maps.app.goo.gl/… or google.com/maps/…) — it is what the served control and the escape link open.',
    ]);
  }

  const rawEmbed = (input.embedUrl ?? "").trim();
  if (rawEmbed === "") {
    fail("maps", raw, [
      "embedUrl is required for the maps provider.",
      "A Maps embed URL cannot be derived from a share link (its pb parameter is opaque to everyone but Google).",
      'Open Share → "Embed a map", copy the iframe\'s src (https://www.google.com/maps/embed?pb=…), and pass it as embedUrl.',
    ]);
  }

  const embed = parseHttps("maps", rawEmbed);
  const embedHost = embed.hostname.toLowerCase();
  const embedOk =
    (embedHost === "google.com" ||
      embedHost === "www.google.com" ||
      embedHost === "maps.google.com") &&
    embed.pathname.startsWith("/maps/embed");

  if (!embedOk) {
    fail("maps", rawEmbed, [
      "embedUrl is not a Google Maps embed URL.",
      'It is the iframe src from Share → "Embed a map" and looks like https://www.google.com/maps/embed?pb=….',
    ]);
  }

  return {
    embedSrc: embed.toString(),
    linkHref: link.toString(),
    /* A link: a short share URL's redirect target and the embed's pb blob
       both keep their meaning in parts a GET form would drop. */
    control: { kind: "link", href: link.toString() },
  };
}

/* --------------------------------------------------------------------------
   FIGMA — the reference application-class adapter (ported from the source's
   toFigmaEmbedSrc, with the attribution string turned into config)
   -------------------------------------------------------------------------- */

/*
  The share link kinds that have an embed view. `proto` is the one the
  facade is usually for; the others are accepted because a page that shows
  a prototype often also wants to show the file it came from, and refusing
  them would mean a second adapter that differed only in a path segment.
*/
const FIGMA_EMBEDDABLE = new Set(["proto", "design", "file", "board", "slides", "deck"]);

function deriveFigma(input: EmbedInput): DerivedEmbed {
  const raw = input.url.trim();
  const parsed = parseHttps("figma", raw);
  const host = parsed.hostname.toLowerCase();

  if (host === "embed.figma.com") {
    fail("figma", raw, [
      "this is already an embed URL.",
      "Pass the share link from Figma's Share dialog, on www.figma.com, and the embed URL is derived from it.",
    ]);
  }

  if (host !== "figma.com" && host !== "www.figma.com") {
    fail("figma", raw, [
      `the host is ${parsed.hostname}, which is not Figma.`,
      "This adapter builds a frame pointing at embed.figma.com, so it only accepts a figma.com share link.",
    ]);
  }

  const kind = segmentsOf(parsed)[0];

  if (kind === undefined || !FIGMA_EMBEDDABLE.has(kind)) {
    fail("figma", raw, [
      `the path starts with /${kind ?? ""}, which has no embed view.`,
      `Figma embeds ${[...FIGMA_EMBEDDABLE].map((one) => `/${one}/`).join(", ")}, and a prototype share link is /proto/.`,
    ]);
  }

  /*
    The path is carried across unchanged and so is the query, because the
    query is where a prototype keeps everything that makes it the right
    prototype: `node-id` is the starting frame, `starting-point-node-id` is
    the flow, and `scaling`/`content-scaling` are how it fits its box.
    Dropping them — which is what a GET form would have done — silently
    opens the file at its first frame instead of at the screen the author
    linked. This is why the Figma control is a link.
  */
  const embed = new URL(`https://embed.figma.com${parsed.pathname}${parsed.search}`);
  /* Figma asks embedders to identify themselves in the URL. Attribution,
     not a credential — and CONFIG here, where the source hardcoded its own
     site name. Omitted entirely when the author does not set it. */
  const embedHost = (input.embedHost ?? "").trim();
  if (embedHost !== "") embed.searchParams.set("embed-host", embedHost);

  return {
    embedSrc: embed.toString(),
    linkHref: raw,
    control: { kind: "link", href: raw },
  };
}

/* --------------------------------------------------------------------------
   IFRAME — the generic adapter: the app-in-an-iframe recipe made concrete.
   The author IS the provider: both URLs are explicit, the display name is a
   required prop, and the doc's recipe section owes the privacy note the
   named adapters ship for free.
   -------------------------------------------------------------------------- */

function deriveIframe(input: EmbedInput): DerivedEmbed {
  const rawEmbed = (input.embedUrl ?? "").trim();
  if (rawEmbed === "") {
    fail("iframe", input.url, [
      "embedUrl is required for the generic adapter.",
      "It is the URL the frame is pointed at; the url prop is the human destination the served control and escape link open (often the same page, sometimes a friendlier one).",
    ]);
  }

  const embed = parseHttps("iframe", rawEmbed);
  const link = parseHttps("iframe", input.url.trim());

  return {
    embedSrc: embed.toString(),
    linkHref: link.toString(),
    control: { kind: "link", href: link.toString() },
  };
}

/* --------------------------------------------------------------------------
   THE TABLE
   -------------------------------------------------------------------------- */

export const EMBED_ADAPTERS: Record<EmbedProvider, EmbedAdapter> = {
  youtube: {
    provider: "youtube",
    providerName: "YouTube",
    glyph: "play",
    /* The player's own feature set; `fullscreen` doubles as the signal for
       the legacy allowfullscreen attribute. Everything absent is denied. */
    allow:
      "accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share",
    strings: {
      openName: "Watch {title} on YouTube",
      escapeLabel: "Watch {title} on YouTube",
    },
    /* ytimg.com is Google: a poster pulled from there is a third-party
       request on page load — the exact thing the facade exists to prevent. */
    posterRefused:
      /(?:^|\.)(?:ytimg\.com|youtube\.com|youtube-nocookie\.com|youtu\.be|googleusercontent\.com|googlevideo\.com)$/i,
    derive: deriveYouTube,
  },
  vimeo: {
    provider: "vimeo",
    providerName: "Vimeo",
    glyph: "play",
    allow: "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture",
    strings: {
      openName: "Watch {title} on Vimeo",
      escapeLabel: "Watch {title} on Vimeo",
    },
    posterRefused: /(?:^|\.)(?:vimeo\.com|vimeocdn\.com)$/i,
    derive: deriveVimeo,
  },
  loom: {
    provider: "loom",
    providerName: "Loom",
    glyph: "play",
    allow: "autoplay; fullscreen; picture-in-picture",
    strings: {
      openName: "Watch {title} on Loom",
      escapeLabel: "Watch {title} on Loom",
    },
    posterRefused: /(?:^|\.)(?:loom\.com|loomcdn\.com)$/i,
    derive: deriveLoom,
  },
  codepen: {
    provider: "codepen",
    providerName: "CodePen",
    glyph: "open",
    allow: "fullscreen",
    strings: {
      openName: "Open {title} on CodePen",
      escapeLabel: "Open {title} on CodePen",
      note: "Hosted by CodePen. Nothing is requested from CodePen until you load it; the embedded pen runs its own code, its keyboard behaviour is CodePen's, and the close control and this link stay outside the frame.",
    },
    posterRefused: /(?:^|\.)(?:codepen\.io|cpwebassets\.com)$/i,
    derive: deriveCodePen,
  },
  maps: {
    provider: "maps",
    providerName: "Google Maps",
    glyph: "open",
    allow: "fullscreen",
    strings: {
      openName: "Open {title} on Google Maps",
      escapeLabel: "Open {title} on Google Maps",
      note: "Hosted by Google Maps. Nothing is requested from Google until you load the map; once loaded, the map is an application — its keyboard behaviour is Google's, and the close control and this link stay outside the frame.",
    },
    posterRefused:
      /(?:^|\.)(?:google\.com|gstatic\.com|googleapis\.com|googleusercontent\.com|ggpht\.com|goo\.gl)$/i,
    derive: deriveMaps,
  },
  figma: {
    provider: "figma",
    providerName: "Figma",
    glyph: "open",
    allow: "clipboard-write; fullscreen",
    strings: {
      openName: "Open {title} in Figma",
      escapeLabel: "Open {title} in Figma",
      /* The source's disclosure, kept sharp: a prototype is the worst-case
         keyboard trap this component mitigates, and the sentence says so
         in plain language. */
      note: "Hosted by Figma. Its keyboard behaviour is Figma's: a prototype captures Tab and the arrow keys once focus is inside the frame, so the close control and this link stay outside it.",
    },
    posterRefused: /(?:^|\.)figma\.com$|^figma-alpha-api\.s3[\w.-]*\.amazonaws\.com$/i,
    derive: deriveFigma,
  },
  iframe: {
    provider: "iframe",
    /* Placeholder — the guard requires the providerName prop for this
       adapter, and the skin substitutes it into every {provider} slot. */
    providerName: "",
    glyph: "open",
    /* Deny everything by default; the frameAllow prop (generic adapter
       only) widens it deliberately, in writing, at the call site. */
    allow: "",
    strings: {},
    posterRefused: null,
    derive: deriveIframe,
  },
};

export function isEmbedProvider(value: string): value is EmbedProvider {
  return Object.hasOwn(EMBED_ADAPTERS, value);
}
