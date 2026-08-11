/*
  The behaviour behind <blocks-video>: the two enhancements a captioned
  native <video> can carry — the reduced-motion-aware looping demo mode, and
  the audio-described-version swap. Everything else about the component is
  deliberately HTML: a paused video with native controls is the only player
  that already works with a screen reader, a switch, a keyboard, and a
  caption menu, and plain captioned playback ships ZERO JavaScript.

  THE MARKUP CANNOT AUTOPLAY, and that is the design, not an omission. An
  `autoplay` attribute has already started before any preference can be
  consulted, so the reduced-motion answer has to be the one that ships and
  the moving one has to be the one that is opted into by script AFTER the
  preference is read. With reduced motion set, with scripting off, or in the
  moment before this bundle arrives, what the reader has is a paused video
  with controls — correct in every failure mode. The build guards refuse the
  attribute; this file additionally strips one from hand-written markup at
  connect (see connectedCallback), because by then it is already moving at a
  reader who was never asked.

  THE OBSERVER DECIDES PLAYBACK IN DEMO MODE, and playing eagerly beside it
  was a real bug in the source this ports (recorded in its own comment,
  carried forward): observe() queues an initial observation, so for a demo
  below the fold that callback arrives a frame later saying "not
  intersecting" and calls pause(), which rejects the play() still resolving
  with an AbortError. Treating that as a refusal stood the demo down
  permanently — scrolling to it afterwards showed a still that never
  started, reproduced on every load. So the observer owns playback, an
  AbortError is a race and not a refusal, and the no-callback case is
  covered by a one-second timer instead of a redundant play().

  AN EXPLICIT PAUSE OUTRANKS THE OBSERVER. Scrolling back to a demo the
  reader stopped and having it start again is the component overruling them;
  the `userPaused` flag wins over every intersection callback until the
  reader presses play again.

  REDUCED MOTION IS LIVE, NOT READ ONCE (conventions §3): the matchMedia
  listener stands a looping demo down mid-loop — pause, native controls
  back, toggle gone, exactly the served arrangement — and someone turning
  the preference off gets the demo back without a reload. The CSS token
  layer is never consulted from here; matchMedia is the only source.

  THE DESCRIBED-VERSION SWAP is enhancement by interception (conventions
  §1): the served control is a REAL link to the audio-described file, which
  navigates — native playback of the described version — before this script
  runs, with scripting off, and if the bundle fails. Once the intercept is
  provably attached the link's name is rewritten to say what it now does
  ("Switch to…" rather than "Watch…"), because a control whose name outlives
  its behaviour is worse than no enhancement. Modified activations
  (meta/ctrl/shift/alt) are passed to the browser untouched — the href
  always points at the version NOT currently in the player, so open-in-new-
  tab stays meaningful. The swap preserves the playhead and the play state,
  and reports itself through the served role="status" region, politely.

  A CUSTOM ELEMENT, for the reason every enhanced component in this kit is
  one: a view-transition router swaps the body without re-running module
  scope, and connectedCallback fires on whatever the swap inserted, every
  time. disconnectedCallback is the full inverse — listeners aborted,
  controls restored, toggle removed, the served src and link text put back —
  so an element a router lifts out and re-inserts passes through
  served-complete and re-enhances cleanly.

  NO WINDOW REGISTRY, and that is a verified property rather than an
  omission: this behaviour mints no ids and installs no document-level
  listeners, so there is no shared sequence or singleton for duplicate
  bundles to corrupt. The only cross-copy hazard is customElements.define,
  which is guarded below.
*/

const TAG_NAME = "blocks-video";

const REDUCED = "(prefers-reduced-motion: reduce)";

/*
  The two glyphs the demo toggle draws. Module constants are the ONLY thing
  innerHTML ever receives in this file; every author-supplied string reaches
  the DOM through textContent or a property assignment, so a label
  containing an angle bracket is a label and not a parse. Marked aria-hidden
  at the source: the button's own text is what gets announced.
*/
const GLYPH = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.14v13.72a1 1 0 0 0 1.52.86l11.14-6.86a1 1 0 0 0 0-1.72L9.52 4.28A1 1 0 0 0 8 5.14Z"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4h3v16H9zM14 4h3v16h-3z"/></svg>',
} as const;

/* ==========================================================================
   STRINGS (conventions §6)

   Flat templates with {placeholders} rather than functions, so the whole
   surface survives a JSON round-trip through the `strings` attribute. The
   demo names are built around the video's own label — DOCUMENT TEXT, re-read
   from the label span on every repaint so in-browser machine translation
   reaches the toggle's name (the same discipline as before-after's badges).
   ========================================================================== */

export interface VideoStrings {
  /** Fallback demo name, used only when hand-written markup carries no
      label span to read the document's own words from. The skin cannot
      produce this case: `label` is a required, build-guarded prop. */
  demoFallback: string;
  /** The demo toggle's name while the demo is paused. {label} */
  playDemo: string;
  /** The demo toggle's name while the demo is playing. {label} */
  pauseDemo: string;
  /** The described-version control as SERVED — a real link that navigates
      to the audio-described file. Rendered by the skin. */
  watchDescribed: string;
  /** The same control once the intercept is attached and activation swaps
      the source in place instead of navigating. */
  switchToDescribed: string;
  /** The control while the described version is in the player. */
  switchToStandard: string;
  /** Announced (role="status", polite) after swapping to the described
      version. */
  describedLoaded: string;
  /** Announced after swapping back. */
  standardLoaded: string;
  /** Served inside <video> for browsers that cannot play the file — the
      sentence before the download link. Rendered by the skin. */
  fallbackLead: string;
  /** The download link's text inside the fallback sentence. */
  fallbackLink: string;
  /** The transcript disclosure's <summary> text. Rendered by the skin. */
  transcriptSummary: string;
}

export const defaultVideoStrings: VideoStrings = {
  demoFallback: "the demo",
  playDemo: "Play {label}",
  pauseDemo: "Pause {label}",
  watchDescribed: "Watch the audio-described version",
  switchToDescribed: "Switch to the audio-described version",
  switchToStandard: "Switch to the standard version",
  describedLoaded: "Audio-described version loaded.",
  standardLoaded: "Standard version loaded.",
  fallbackLead: "This browser cannot play the video.",
  fallbackLink: "Download the video file",
  transcriptSummary: "Transcript",
};

/*
  The one legal way to merge string layers, shared by this behaviour and the
  Astro skin (which renders the SERVED link text, fallback sentence, and
  transcript summary from the same defaults). A plain spread would let an
  explicit `{ playDemo: undefined }` — legal under Partial<VideoStrings>,
  and the natural product of conditional object building — clobber a
  default and name a control "undefined". Only present string values on
  known keys override; later layers win. Same shape as
  mergeNarrationStrings/mergeBeforeAfterStrings (DECISIONS entry 11).
*/
export function mergeVideoStrings(
  ...layers: Array<Partial<VideoStrings> | null | undefined>
): VideoStrings {
  const merged: VideoStrings = { ...defaultVideoStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultVideoStrings) bag[key] = value;
    }
  }
  return merged;
}

/** Substitutes {name} placeholders; unknown placeholders pass through. */
function format(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = values[key];
    return value === undefined ? whole : value;
  });
}

/** Forgiving parse of the `strings` JSON attribute: a malformed value gets
    the defaults plus a console note, never a broken widget. */
function parseStrings(raw: string | null): Partial<VideoStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<VideoStrings>;
    }
  } catch {
    /* fall through to the warning */
  }
  console.warn(
    `[${TAG_NAME}] Ignoring an invalid strings attribute. Expected a JSON object of strings.`,
  );
  return {};
}

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time — which
  would make this module unsafe to import from code that also runs
  server-side, a property every file in behaviors/ keeps (see ./shared). The
  stand-in base is never instantiated there: connectedCallback only exists
  in a browser, and the guarded define below never runs without
  customElements. This is what lets the Astro skin import the strings
  helpers above in frontmatter.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/** Everything teardown needs to restore the served arrangement. */
interface VideoUi {
  video: HTMLVideoElement;
  /** The positioning context the demo toggle is appended to. */
  stage: HTMLElement | null;
  /** The visually hidden label span — read per paint, never snapshotted. */
  labelSpan: Element | null;
  /** The described-version link, when the markup serves one. */
  describedLink: HTMLAnchorElement | null;
  /** The served role="status" region for swap announcements. */
  status: HTMLElement | null;
  aborter: AbortController;
  /** Served attribute values, restored verbatim on disconnect. */
  servedSrc: string | null;
  /** The served preload attribute (normally "none"): takeOver() promotes it
      to "auto" for the loop, so both standDown() and teardown() must put the
      served value back — a paused video left on preload="auto" invites the
      whole file's download, the exact cost preload="none" exists to avoid. */
  servedPreload: string | null;
  servedLinkHref: string | null;
  servedLinkText: string | null;
  /** The described file's resolved URL, captured at connect. */
  describedHref: string | null;
}

export class BlocksVideo extends BaseElement {
  private ui: VideoUi | null = null;
  private attrStrings: Partial<VideoStrings> = {};
  private stringsOverride: Partial<VideoStrings> | null = null;
  private text: VideoStrings = { ...defaultVideoStrings };

  /* Demo-mode state. */
  private motion: MediaQueryList | null = null;
  private observer: IntersectionObserver | null = null;
  private seen = false;
  private fallbackTimer: number | null = null;
  private toggle: HTMLButtonElement | null = null;
  /*
    An explicit pause outranks everything below it. Scrolling back to a demo
    the reader stopped and having it start again is the component overruling
    them (the roadmap keeps this verbatim from the source).
  */
  private userPaused = false;

  /* Described-swap state: true while the described version is in the
     player. */
  private described = false;
  /*
    The double-swap race (see swapDescribed): each swap seeks back to the
    playhead on loadedmetadata, and a second activation before metadata
    arrives must both invalidate the first listener (both would run on the
    one eventual event, in insertion order, the stale seek losing) and reuse
    the FIRST capture of the playhead — by the second click the media load
    algorithm has already reset the element to 0/paused, so re-reading it
    would break the swap's own "preserves the playhead" promise.
  */
  private swapGeneration = 0;
  private pendingSwap: { at: number; wasPlaying: boolean } | null = null;

  /*
    Framework users set `strings` as a property, possibly before this class
    is defined; the own-property re-route in connectedCallback catches a
    pre-upgrade set. A post-attach set re-resolves and repaints, so late
    localisation is applied rather than queued.
  */
  get strings(): Partial<VideoStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<VideoStrings> | null) {
    this.stringsOverride = value;
    if (this.ui !== null) {
      this.resolveText();
      this.paint();
    }
  }

  connectedCallback(): void {
    /* Re-entrancy gate and CSS gate in one attribute, exactly as tabs,
       narration, and before-after: connectedCallback fires again on an
       in-document move, and enhancing twice would double-bind listeners. */
    if (this.hasAttribute("data-blocks-ready")) return;

    const video = this.querySelector("video");
    if (video === null) return;

    /*
      The reader-protective repair for hand-written markup that carried the
      one attribute the guards exist to refuse: by the time this runs, an
      `autoplay` attribute has already started a video at a reader whose
      motion preference was never consulted. Standing aside would be
      "served HTML is correct" in the letter and a moving page in fact, so
      the attribute is removed and the element paused — back to the state
      every legal document ships. The component path cannot reach this
      line — <Video> exposes no autoplay prop, so its markup can never
      carry the attribute; keep it that way (docs/ROADMAP: "no autoplay,
      in any component, behind any option").
    */
    if (video.hasAttribute("autoplay")) {
      video.removeAttribute("autoplay");
      video.pause();
      console.warn(
        `[${TAG_NAME}] Removed an autoplay attribute: markup that autoplays has already ` +
          "started before any motion preference could be read. Use the demo attribute " +
          "(with silent and a text equivalent) instead; the runtime opts in only after " +
          "checking prefers-reduced-motion.",
      );
    }

    const wantsDemo = this.hasAttribute("demo");
    const stage = this.querySelector<HTMLElement>(".blocks-video__stage");
    const describedLink = this.querySelector<HTMLAnchorElement>(
      "a.blocks-video__described-link[href]",
    );

    /*
      Nothing to enhance is a legal, complete state: a captioned video with
      native controls is HTML and ships no behaviour at all. Returning
      WITHOUT the ready attribute is deliberate — data-blocks-ready asserts
      attached behaviour, and stamping it on a component whose behaviour
      declined would let CSS rearrange a document no script is driving.
      Demo mode additionally needs the stage (the toggle's positioning
      context); without one the served paused-with-controls document is
      kept rather than a control being pinned to the wrong box.
    */
    const canDemo = wantsDemo && stage !== null;
    const canSwap = describedLink !== null;
    if (!canDemo && !canSwap) return;

    this.attrStrings = parseStrings(this.getAttribute("strings"));

    /* Upgrade race: a property set before define() landed on the instance
       itself, shadowing the prototype accessor. Re-route it. */
    if (Object.hasOwn(this, "strings")) {
      const own = (this as Record<string, unknown>).strings;
      delete (this as Record<string, unknown>).strings;
      if (own !== null && typeof own === "object") {
        this.stringsOverride = own as Partial<VideoStrings>;
      }
    }

    const aborter = new AbortController();
    this.ui = {
      video,
      stage,
      labelSpan: this.querySelector(".blocks-video__label"),
      describedLink,
      status: this.querySelector<HTMLElement>(".blocks-video__status"),
      aborter,
      servedSrc: video.getAttribute("src"),
      servedPreload: video.getAttribute("preload"),
      servedLinkHref: describedLink?.getAttribute("href") ?? null,
      servedLinkText: describedLink?.textContent ?? null,
      /* The .href PROPERTY, not the attribute: it resolves relative URLs
         against the document, so assigning it to video.src later cannot
         re-resolve against a different base. */
      describedHref: describedLink?.href ?? null,
    };

    this.resolveText();

    if (canSwap && describedLink !== null) {
      describedLink.addEventListener(
        "click",
        (event) => {
          /*
            Modified activations belong to the browser (the Figma facade's
            discipline, generalized by the audit): meta/ctrl/shift/alt mean
            "open elsewhere", and the href always names the version NOT in
            the player, so the browser's own behaviour stays meaningful.
            Auxiliary (middle) clicks never fire `click`, so they pass by
            construction.
          */
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          this.swapDescribed();
        },
        { signal: aborter.signal },
      );
    }

    if (canDemo) {
      this.motion = window.matchMedia(REDUCED);
      /* Live, not read once (conventions §3). Someone turning reduced
         motion on while a demo is looping should see it stop mid-loop, and
         someone turning it off should not have to reload to get the demo
         they were promised. */
      this.motion.addEventListener("change", this.onMotionChange, { signal: aborter.signal });
    }

    /*
      THE HANDOVER: every intercept above is attached, so the names may now
      describe the new behaviour (conventions §1 — a control whose name
      outlives its behaviour is worse than no enhancement) and the ready
      attribute may be set. The demo's takeover runs after it because it is
      itself gated on the live motion preference.
    */
    this.setAttribute("data-blocks-ready", "");
    this.paint();
    if (canDemo) this.applyMotion();
  }

  disconnectedCallback(): void {
    this.teardown();
  }

  /* ------------------------------------------------------------- strings */

  private resolveText(): void {
    /* mergeVideoStrings, not a spread: an explicit undefined entry (legal
       under Partial<VideoStrings>) must never clobber a default. */
    this.text = mergeVideoStrings(this.attrStrings, this.stringsOverride);
  }

  /*
    The demo's name is the document's own words: the visually hidden label
    span the skin renders from its required `label` prop (which also names
    the <video> via aria-labelledby). Read on every repaint, never
    snapshotted, because in-browser machine translation rewrites text nodes
    after connect and translates no attribute — the discipline before-after
    records for its badges.
  */
  private demoName(): string {
    const label = (this.ui?.labelSpan?.textContent ?? "").trim();
    return label !== "" ? label : this.text.demoFallback;
  }

  /* Repaints every name this behaviour owns from current strings + document
     text. Called at attach and whenever strings change. */
  private paint(): void {
    const ui = this.ui;
    if (ui === null) return;
    if (this.toggle !== null) this.paintToggle(this.toggle);
    if (ui.describedLink !== null) this.paintDescribedLink();
  }

  /* ------------------------------------------------------ described swap */

  private paintDescribedLink(): void {
    const ui = this.ui;
    const link = ui?.describedLink;
    if (ui === null || link === null || link === undefined) return;

    if (this.described) {
      link.textContent = this.text.switchToStandard;
      /* The file NOT in the player, so modified activations and copied
         links stay truthful. */
      if (ui.servedSrc !== null) link.setAttribute("href", ui.servedSrc);
    } else {
      link.textContent = this.text.switchToDescribed;
      if (ui.servedLinkHref !== null) link.setAttribute("href", ui.servedLinkHref);
    }
  }

  private swapDescribed(): void {
    const ui = this.ui;
    if (ui === null || ui.describedHref === null || ui.servedSrc === null) return;
    const video = ui.video;

    /*
      Captured BEFORE src is assigned (assigning src runs the media load
      algorithm, which resets the position and pauses). While a previous
      swap's metadata is still in flight the element already reads 0/paused,
      so the pending capture — the real playhead — wins over re-reading it;
      the generation counter invalidates the superseded listener (see the
      field comment).
    */
    const at = this.pendingSwap?.at ?? video.currentTime;
    const wasPlaying = this.pendingSwap?.wasPlaying ?? (!video.paused && !video.ended);
    this.pendingSwap = { at, wasPlaying };
    const generation = ++this.swapGeneration;

    this.described = !this.described;
    /*
      Setting src runs the media load algorithm; the caption and description
      <track> children stay in place, which is the point of the swap being a
      source swap rather than a player swap — the described version carries
      the same speech, so the same captions apply.
    */
    video.src = this.described ? ui.describedHref : ui.servedSrc;

    video.addEventListener(
      "loadedmetadata",
      () => {
        /* A later swap superseded this one: only the newest listener may
           seek, or the stale one's play() and the fresh one's seek interleave
           on the single eventual event. */
        if (generation !== this.swapGeneration) return;
        this.pendingSwap = null;
        /* Clamp, because the two files can differ in length by a breath. */
        video.currentTime = Math.min(at, Math.max(0, video.duration - 0.001));
        if (wasPlaying) {
          /*
            A refusal here (power saving, data saver) leaves a paused video
            with NATIVE controls in front of the reader — the pause is
            visible and the play button works, so no failure latch is
            needed; the catch only keeps an unhandled rejection out of the
            console.
          */
          video.play().catch(() => {});
        }
      },
      { once: true, signal: ui.aborter.signal },
    );

    this.paintDescribedLink();

    /* The polite report. role="status" is in the served markup so the
       region predates the announcement — a live region minted in the same
       breath as its first message is a region many readers never hear. */
    if (ui.status !== null) {
      ui.status.textContent = this.described ? this.text.describedLoaded : this.text.standardLoaded;
    }
  }

  /* ----------------------------------------------------------- demo mode */

  private onMotionChange = (): void => this.applyMotion();

  private applyMotion(): void {
    if (this.motion?.matches) this.standDown();
    else this.takeOver();
  }

  /*
    Back to exactly what the markup shipped: paused, with native controls.
    `loop` and `muted` are left alone rather than cleared, because they are
    in the served markup and this is a restore, not a new state. A reader
    with reduced motion who then presses play has asked for the clip, and
    the controls in front of them are the pause mechanism SC 2.2.2 wants.
  */
  private standDown(): void {
    const ui = this.ui;
    if (ui === null) return;
    const video = ui.video;

    this.clearWatchers();

    video.pause();
    video.controls = true;
    this.restorePreload(ui);

    /*
      The toggle is never removed out from under keyboard focus (the kit
      discipline DECISIONS entry 11 records for the narration mini): the
      concrete path is a keyboard reader pressing the toggle to resume, the
      play() being refused (low power mode, data saver — see startDemo), and
      the refusal handler landing here to remove the very button holding
      document.activeElement — dropping focus to <body> exactly as the
      controls change. Focus walks to the video first: the same pass just
      restored its native controls, so it is both the natural next stop and
      the working pause mechanism. preventScroll, because a live
      reduced-motion change can stand down a demo anywhere on the page.
    */
    if (this.toggle !== null && this.toggle.contains(document.activeElement)) {
      video.focus({ preventScroll: true });
    }
    this.toggle?.remove();
    this.toggle = null;
  }

  /** Puts the served preload attribute back after takeOver() promoted it to
      "auto" — part of "stand down restores exactly the served arrangement". */
  private restorePreload(ui: VideoUi): void {
    if (ui.servedPreload === null) ui.video.removeAttribute("preload");
    else ui.video.setAttribute("preload", ui.servedPreload);
  }

  private takeOver(): void {
    const ui = this.ui;
    if (ui === null || ui.stage === null) return;
    const video = ui.video;

    /*
      The replacement pause control is wired BEFORE the native controls are
      removed (narration's discipline, DECISIONS entry 10): at no instant is
      the reader holding a moving picture with no pause mechanism — SC 2.2.2
      is what this toggle exists to satisfy.
    */
    if (this.toggle === null) this.toggle = this.buildToggle(ui.stage, ui.aborter.signal);

    video.controls = false;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";

    if (this.observer !== null) return;

    /* The observer owns playback; the case it cannot cover is covered by a
       timer instead of a redundant play() — see the file header for the
       AbortError post-mortem that shaped this. */
    if (!("IntersectionObserver" in window)) {
      this.startDemo();
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        this.seen = true;
        for (const entry of entries) {
          if (entry.isIntersecting) this.startDemo();
          else this.ui?.video.pause();
        }
      },
      /* A little ahead of the viewport, so the first frame is decoded by
         the time it arrives rather than a beat after. */
      { rootMargin: "200px 0px" },
    );

    this.observer.observe(this);

    this.fallbackTimer = window.setTimeout(() => {
      if (!this.seen) this.startDemo();
    }, 1000);
  }

  private clearWatchers(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.seen = false;
    if (this.fallbackTimer !== null) window.clearTimeout(this.fallbackTimer);
    this.fallbackTimer = null;
  }

  private startDemo(): void {
    const video = this.ui?.video;
    if (video === undefined || this.userPaused) return;

    video.play().catch((error: unknown) => {
      /*
        An AbortError means a pause() overtook this play(), which is a race
        and not a refusal: scrolling quickly past a demo produces it, and
        the next intersection starts it again. Anything else is the browser
        declining — low power mode, a data saver, a codec it will not
        decode without a gesture. The reader is then looking at a still
        with no way to start it, so the native controls come back and the
        toggle goes away. Silence there would be a dead video.
      */
      if (error instanceof DOMException && error.name === "AbortError") return;
      this.standDown();
    });
  }

  private buildToggle(stage: HTMLElement, signal: AbortSignal): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "blocks-video__toggle";
    button.setAttribute("data-blocks-part", "video-toggle");
    /*
      The visible-label option (the roadmap's fix for the audit gap: a lone
      icon control over moving picture). toggle-label="visible" renders the
      action as visible text beside the glyph; the default keeps the icon
      with visually hidden text plus a title tooltip.
    */
    if (this.getAttribute("toggle-label") === "visible") {
      button.classList.add("blocks-video__toggle--labeled");
    }
    this.paintToggle(button);

    button.addEventListener(
      "click",
      () => {
        const video = this.ui?.video;
        if (video === undefined) return;

        this.userPaused = !video.paused;

        if (this.userPaused) video.pause();
        else void video.play().catch(() => this.standDown());

        if (this.toggle !== null) this.paintToggle(this.toggle);
      },
      { signal },
    );

    stage.append(button);
    return button;
  }

  /*
    The name changes with the state rather than the button reporting a
    pressed state, because there is no "pressed" here: it is two different
    actions behind one control, the way a media player's own play and pause
    are. Both names say what pressing it will do next, and both are named
    after the demo — a page with three demos is otherwise three identical
    controls.

    innerHTML only ever receives a module constant; the label reaches the
    DOM through textContent (see GLYPH).
  */
  private paintToggle(button: HTMLButtonElement): void {
    const name = format(this.userPaused ? this.text.playDemo : this.text.pauseDemo, {
      label: this.demoName(),
    });

    button.innerHTML = this.userPaused ? GLYPH.play : GLYPH.pause;

    const text = document.createElement("span");
    if (button.classList.contains("blocks-video__toggle--labeled")) {
      text.className = "blocks-video__toggle-text";
      text.setAttribute("data-blocks-part", "video-toggle-text");
    } else {
      text.className = "blocks-visually-hidden";
      /* Supplemental tooltip for sighted pointer users in icon mode — the
         only channel naming WHICH demo this drives on a multi-video page.
         Never a substitute for the text (DECISIONS entry 11's precedent). */
      button.title = name;
    }
    text.textContent = name;
    button.append(text);
  }

  /* ------------------------------------------------------------ teardown */

  /*
    The full inverse of connectedCallback: listeners aborted, watchers
    cleared, the toggle removed, native controls restored, the served src,
    preload, and link text/href put back, the status region emptied. A router that
    lifts this element out and re-inserts it therefore passes through
    served-complete and re-enhances cleanly; one that discards it leaks
    nothing (every listener hangs off the aborted controller).
  */
  private teardown(): void {
    const ui = this.ui;
    if (ui === null) return;

    ui.aborter.abort();
    this.clearWatchers();
    this.motion = null;

    this.toggle?.remove();
    this.toggle = null;
    this.userPaused = false;

    const video = ui.video;
    video.pause();
    video.controls = true;
    this.restorePreload(ui);
    if (this.described && ui.servedSrc !== null) {
      video.src = ui.servedSrc;
    }
    this.described = false;
    this.pendingSwap = null;

    const link = ui.describedLink;
    if (link !== null) {
      if (ui.servedLinkText !== null) link.textContent = ui.servedLinkText;
      if (ui.servedLinkHref !== null) link.setAttribute("href", ui.servedLinkHref);
    }

    if (ui.status !== null) ui.status.textContent = "";

    this.removeAttribute("data-blocks-ready");
    this.ui = null;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-video": BlocksVideo;
  }
}

/*
  Guarded, because an Astro component's <script> and a page template's
  runtime import can both pull this module into one page — and duplicate
  bundles can each carry a copy — while customElements.define throws on a
  second registration of the same name. Off the DOM there is no
  customElements and nothing to define.

  This module is consumed by BARE IMPORT for this side effect, so it MUST be
  listed in @blocks-md/core's `sideEffects` (DECISIONS.md entry 9) — an
  optimizing bundler would otherwise drop the import and every demo would
  ship served-only with no error anywhere.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksVideo);
  }
}

export default BlocksVideo;
