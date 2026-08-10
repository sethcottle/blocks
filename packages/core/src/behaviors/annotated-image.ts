/*
  The behaviour behind <blocks-annotated-image>: a screenshot with numbered
  callout discs that are a spatial index into a real ordered list of
  annotations below the image.

  THE LIST IS THE CONTENT AND THE DISCS ARE AN INDEX INTO IT. That hierarchy
  is the component's whole design and this file must never invert it: the
  annotations are a real <ol> in the document, in reading order, complete and
  readable with no JavaScript at all. Every marker is a real fragment link
  (`href="#…-note-3"`) to a note carrying `tabindex="-1"`, so with this bundle
  blocked, still in flight, or failed outright, activating a marker already
  scrolls to its note AND moves focus to it, using nothing but the browser,
  and `:target` already highlights the note it landed on. Enhancement here is
  genuinely additive; every early return below leaves that working document
  exactly as it was served (conventions §1).

  WHAT THIS SCRIPT ADDS, and it is deliberately little:

  1. THE REVERSE DIRECTION, which is the one thing no selector can express:
     reading down the list and wanting to know where entry four points.
     Hovering or focusing a note lights its marker (`data-current` on the
     pin), and — symmetrically — hovering or focusing a marker lights its
     note (`aria-current` on the note), so the index works both ways round.
     `aria-current` lives on the NOTE rather than the marker because the note
     is the content, and "current" is a claim about which annotation is being
     read.

  2. HISTORY-PRESERVING FORWARD NAVIGATION. A fragment link writes a history
     entry, so six markers would be six Back presses to leave a page the
     reader never left. The click handler takes the forward direction over:
     preventDefault, set the highlight, then focus() the note by hand —
     because preventing the default prevents the focus move too, and a marker
     that stopped moving focus would be worse than the link it replaced.
     focus() scrolls the note into view on its own, without smooth behaviour,
     so there is no motion here to make conditional and no matchMedia to
     consult. Modified clicks (Cmd/Ctrl/Shift/Alt) are left entirely to the
     browser: they ask for its own link affordances — new tab, new window —
     and taking them over would subtract from a control that already worked.

  3. A TOUCH STORY FOR THE REVERSE DIRECTION, which the source this was
     ported from did not have. `pointerover` on a coarse pointer is a
     transient side effect of the tap, not an intent, so it is ignored for
     `pointerType === "touch"` and the tap itself is the gesture instead:
     tapping a note TOGGLES its highlight (tap again to clear), which is the
     stationary-finger equivalent of a hover that can leave. Marker taps are
     not toggles — a marker is a link, its meaning is "take me to the entry",
     and the sticky highlight it sets on the way is the touch highlight for
     that direction. Taps on interactive content INSIDE a note (notes may
     carry real links — see the naming contract below) are left entirely to
     that content.

  ONE STICKY STATE rather than a hover state and a selected state. Sticky
  because the point of lighting a marker is to look at the picture, and a
  highlight that cleared as the pointer left the note would be gone before
  the eye arrived. Nothing clears it except another annotation taking it —
  or, on touch, the same note tapped again.

  THE NAMING CONTRACT, enforced by the skin and its guards rather than here,
  but load-bearing for what this file may touch: each marker's accessible
  name is a SHORT served string ("Annotation 3", a visually hidden span —
  document text, conventions §5), and the note's full content reaches the
  marker as its accessible DESCRIPTION via `aria-describedby` pointing at the
  note's id. Name by value, description by reference: the name stays short
  enough to be a link name, and the note body is freed to carry <code>, <em>,
  and links as real content, because nothing flattens it into a name any
  more. This script must never rewrite marker names — they name what the link
  already is, they are correct before enhancement, and rewriting them from
  note text would re-create the flattening this contract exists to end.

  A CUSTOM ELEMENT, not a querySelectorAll loop at module scope, for the
  reason tabs.ts records at length (conventions §5): a view-transition router
  swaps the document body without re-running bundled modules, and
  connectedCallback fires on whatever the swap inserted, every time. The
  platform's upgrade machinery IS the re-init mechanism, so this file needs
  onPageLoad() from ./shared for nothing. It is also what makes the
  hand-written `.md` authoring form honest: <blocks-annotated-image> is plain
  HTML and a post writes exactly what the Astro skin renders. Registration
  happens at import time, which means this module MUST be listed in core's
  package.json `sideEffects` (DECISIONS entry 9) or bundlers will drop the
  bare import and every instance ships served-only with no error anywhere.

  NO STRINGS OBJECT, and that is a verified property rather than an omission
  (conventions §6 requires every hardcoded UI string to be overridable; this
  file satisfies it by containing none). Every human-readable string in the
  component is served document text: the marker names and the marker-layer
  label are rendered by the skin (and overridable there through its `strings`
  prop), and this behaviour announces nothing, labels nothing, and rewrites
  nothing. A translated document produces a translated component with no
  extra wiring.

  NO WINDOW REGISTRY, also verified rather than forgotten: this behaviour
  mints no ids, owns no document-level listeners, and keeps all state on the
  element instance itself, so there is nothing a duplicate bundle could
  double-bind. The guarded define below means only one copy's class upgrades
  elements; the loser's copy simply never instantiates.
*/

const TAG_NAME = "blocks-annotated-image";

const FRAME = ".blocks-annotated-image__frame";
const MARKERS = ".blocks-annotated-image__markers";
const PIN = ".blocks-annotated-image__pin";
const MARKER = ".blocks-annotated-image__marker";
const NOTES = ".blocks-annotated-image__notes";
const NOTE = ".blocks-annotated-image__note";

/*
  Interactive content a note is allowed to carry (the naming contract above
  is what makes that legal). A tap that lands on any of these belongs to that
  control, not to the highlight toggle: a reader following a link inside note
  four did not ask for note four's highlight to flip off under them.
*/
const NOTE_INTERACTIVE = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "audio[controls]",
  "video[controls]",
  "[contenteditable]",
].join(",");

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time — which
  would make this module unsafe to import from code that also runs
  server-side, a property every file in behaviors/ keeps (see ./shared). The
  stand-in base is never instantiated there: connectedCallback only exists in
  a browser, and the guarded define below never runs without customElements.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

export class BlocksAnnotatedImage extends BaseElement {
  #pins: HTMLElement[] = [];
  #notes: HTMLElement[] = [];
  #current = -1;

  /*
    The pointer type of the most recent pointerdown inside this element.
    click events are PointerEvents in current engines and carry pointerType
    themselves; this is the fallback for engines that still dispatch click as
    a plain MouseEvent, so the touch-toggle below never has to guess from a
    media query that cannot see which of a hybrid device's pointers was used.
  */
  #lastPointerType = "";

  /*
    The annotation index the focus half of the CURRENT tap selected, so the
    click half can tell "this tap just lit it" from "it was already lit when
    the finger came down". A tap focuses the note (tabindex="-1" makes it
    click-focusable), and focus fires between pointerdown and click — so
    without this record, focusin would select the note a beat before the
    click saw an already-current note and toggled it straight back off,
    eating every first tap. Reset on pointerdown, so it never outlives the
    gesture that set it.
  */
  #tapSelected = -1;

  connectedCallback(): void {
    /* connectedCallback fires again whenever the element is moved in the
       DOM, and the listeners below live on the element object itself, so
       they survive a disconnect/reconnect. The ready attribute is the
       re-entrancy gate as well as the CSS gate: a router swap inserts
       freshly parsed served HTML, which never carries it. */
    if (this.hasAttribute("data-blocks-ready")) return;

    /* Direct-child paths rather than bare descendant queries, so a note
       that one day embeds other kit markup cannot hand this instance
       elements it does not own. */
    this.#pins = Array.from(
      this.querySelectorAll<HTMLElement>(`:scope > ${FRAME} > ${MARKERS} > ${PIN}`),
    );
    this.#notes = Array.from(this.querySelectorAll<HTMLElement>(`:scope > ${NOTES} > ${NOTE}`));

    /* The build guards refuse a marker/note count mismatch, so reaching one
       here means markup that never went through them. Doing nothing leaves
       the fragment links working, which is the correct failure. */
    if (this.#pins.length === 0 || this.#pins.length !== this.#notes.length) return;

    this.addEventListener("pointerdown", (event: PointerEvent) => {
      this.#lastPointerType = event.pointerType;
      /* A new gesture: whatever the previous tap selected is history. */
      this.#tapSelected = -1;
    });

    this.addEventListener("click", (event: MouseEvent) => this.#onClick(event));

    /*
      The reverse (and symmetric forward) hover direction, for fine pointers
      only: on touch, pointerover is a transient artifact of the tap — it
      would select the note a beat before the click handler saw an
      already-current note and toggled it straight back off, eating the tap.
      The tap is handled as a toggle in #onClick instead.
    */
    this.addEventListener("pointerover", (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const index = this.#resolve(event.target);
      if (index !== -1) this.#select(index);
    });

    /*
      Keyboard focus drives the same coupling, in both directions: tabbing
      onto a marker lights its note, and landing on a note (which is where a
      followed marker puts focus, and where Tab travels once notes carry real
      links) lights its marker. focusin rather than focus because focus does
      not bubble; this also catches focus entering a link INSIDE a note,
      which still names which annotation is being read.

      On touch this focusin is the LEADING EDGE OF THE TAP — pointerdown has
      run, click has not, and the tap's focus move lands here. Selecting
      without recording that would hand #onClick an already-current note and
      the toggle would clear it: the exact select-a-beat-early race the
      pointerover filter above exists to prevent, reproduced one event later
      through focus. So when the pointer was a touch and this focus CHANGES
      the selection, the index is remembered in #tapSelected and the click
      half treats the tap as the selection it is, not a request to clear.
      An already-current note is deliberately not recorded: tapping it again
      is the toggle-off, and (already focused) it usually re-fires no focusin
      at all.
    */
    this.addEventListener("focusin", (event: FocusEvent) => {
      const index = this.#resolve(event.target);
      if (index === -1) return;
      if (this.#lastPointerType === "touch" && index !== this.#current) {
        this.#tapSelected = index;
      }
      this.#select(index);
    });

    /* Last, and the only thing the stylesheet may gate on. Until this line
       the served document is what the reader has, and it is a correct one. */
    this.setAttribute("data-blocks-ready", "");
  }

  disconnectedCallback(): void {
    /* The highlight is reader state, not content. Clearing it on disconnect
       means a bfcache re-entry or a router move re-presents the served
       arrangement rather than a stale "current" claim; the listeners
       themselves stay on the element object and the ready gate above keeps
       them single. */
    this.#clear();
  }

  /** Maps an event target to the annotation index it belongs to — through
      either end of the association — or -1 for everything else. */
  #resolve(target: EventTarget | null): number {
    if (!(target instanceof Element)) return -1;

    const marker = target.closest(MARKER);
    if (marker && this.contains(marker)) {
      return this.#pins.findIndex((pin) => pin.contains(marker));
    }

    const note = target.closest(NOTE);
    if (note && this.contains(note)) {
      return this.#notes.indexOf(note as HTMLElement);
    }

    return -1;
  }

  #onClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const marker = target.closest(MARKER);
    if (marker && this.contains(marker)) {
      /*
        A MODIFIED click is a request for the browser's own link affordance —
        new tab, new window, download — and the marker is a real link that
        honours all of them. Intercepting would trade that affordance for an
        in-page highlight nobody asked for, and enhancement here must only
        ever add (see the header). click fires for the primary button only,
        so no button check is needed.
      */
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const index = this.#pins.findIndex((pin) => pin.contains(marker));
      if (index === -1) return;

      /*
        THE FORWARD DIRECTION, taken over from the browser for one reason: a
        fragment link writes a history entry, and six markers would be six
        Back presses. Focus is then moved by hand, because preventing the
        default prevents the focus move too. Never a toggle, on any pointer:
        the marker is a link and its meaning is "take me to the entry" — the
        sticky highlight it sets on the way is the touch highlight for this
        direction.
      */
      event.preventDefault();
      this.#select(index);
      this.#notes[index]?.focus();
      return;
    }

    const note = target.closest(NOTE);
    if (!note || !this.contains(note)) return;

    /* A tap on a link (or other control) inside the note belongs to it. */
    if (target.closest(NOTE_INTERACTIVE)) return;

    const index = this.#notes.indexOf(note as HTMLElement);
    if (index === -1) return;

    /*
      THE TOUCH REVERSE DIRECTION: tap toggles, because a coarse pointer has
      no hover to leave. Fine pointers return here untouched — their
      pointerover already runs the sticky selection, and letting a mouse
      click toggle would clear the highlight under the pointer that just
      set it.
    */
    const pointerType =
      typeof PointerEvent !== "undefined" && event instanceof PointerEvent
        ? event.pointerType
        : this.#lastPointerType;
    if (pointerType !== "touch") return;

    if (index === this.#current) {
      /*
        Current because THIS tap's own focusin selected it (the tap-order
        race the #tapSelected field exists to absorb): the tap is a select,
        already done, and clearing here would eat it. Only a note that was
        current BEFORE the finger came down toggles off.
      */
      if (index === this.#tapSelected) {
        this.#tapSelected = -1;
        return;
      }
      this.#clear();
    } else {
      this.#select(index);
    }
  }

  /*
    The single writer of the highlight, at both ends, so the pin and the note
    cannot disagree about which annotation is current (the same single-writer
    argument tabs.ts makes for select()).
  */
  #select(index: number): void {
    if (index === this.#current) return;

    if (this.#current !== -1) {
      this.#pins[this.#current]?.removeAttribute("data-current");
      this.#notes[this.#current]?.removeAttribute("aria-current");
    }

    const pin = this.#pins[index];
    const note = this.#notes[index];
    if (pin === undefined || note === undefined) return;

    pin.setAttribute("data-current", "");
    /* On the note rather than the marker: the note is the content, and
       "current" is a claim about which annotation is being read. */
    note.setAttribute("aria-current", "true");

    this.#current = index;
  }

  #clear(): void {
    if (this.#current === -1) return;
    this.#pins[this.#current]?.removeAttribute("data-current");
    this.#notes[this.#current]?.removeAttribute("aria-current");
    this.#current = -1;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-annotated-image": BlocksAnnotatedImage;
  }
}

/*
  Guarded, because an Astro component's <script> and a post template's
  runtime import can both pull this module into one page — and duplicate
  bundles can each carry a copy — while customElements.define throws on a
  second registration of the same name. First registrant wins; there is no
  shared state for the loser to miss. Off the DOM there is no customElements
  and nothing to define.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksAnnotatedImage);
  }
}

export default BlocksAnnotatedImage;
