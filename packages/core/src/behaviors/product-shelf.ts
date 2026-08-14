/*
  The behaviour behind <blocks-product-shelf>: a row of product cards on a
  native horizontal scroller, keyboard-complete.

  THE STATE MACHINE IS NOT HERE. The conditional tab stop, the region's name,
  the operating hint, the never-demote-under-focus rule, the observers and the
  disconnected restore all come from BlocksScrollRegion (./scroll-region),
  which is the kit's one implementation of them and carries the full argument
  in its header. The shelf was the third component in the kit to want that
  machine; writing a second overflow observer for it would have been the
  drift DECISIONS.md entry 16 warns about, so the machine moved out of prose.ts
  and this file subclasses it.

  WHAT IS ADDED HERE IS EXACTLY THE THREE THINGS THE BROWSER DOES NOT DO ON
  THIS AXIS, each one established in the source by measurement rather than by
  assumption:

  1. HOME AND END. They are BLOCK-axis keys, so on a scroller that moves only
     on the inline axis the browser hands them to the document: pressing End
     on a focused shelf jumps to the foot of the page. Scoped to the shelf's
     own tab stop — `event.target !== scroller` leaves them alone inside a
     card, where the reader is on an ordinary link and Home still means the
     top of the page — and left entirely alone on a shelf with nowhere to go,
     rather than swallowed.

     The ARROW keys are deliberately absent from this file. A focused scroll
     container already scrolls on arrow press; that is the platform's, it is
     the whole reason the viewport is the tab stop, and re-implementing it
     would only be a chance to get it wrong.

  2. THE INLINE FOCUS REVEAL. On the inline axis Chromium reveals an element
     only when it is ENTIRELY out of view and treats one with any sliver
     showing as already visible — and a sliver is exactly what a fractional
     per-view puts at an edge. Measured in the source at 400px: tabbing to
     the second card left scrollLeft at 0 with 173px of a 262px card outside
     the scrollport and the right half of its focus ring cut off by the edge.
     revealInline() (./scroll-region) does the reveal, reading
     `scroll-padding-inline` from the computed style so the reveal and the
     edge fade stay on one number.

  3. THE STEP BUTTONS. Pointer-only, and they exist because a desktop mouse
     usually has no horizontal wheel, which makes them the only single-click
     way to move a shelf. They are `aria-hidden` and `tabindex="-1"` in the
     served markup — not belt and braces, the rule: aria-hidden must not
     contain anything tabbable — and really `disabled` at the ends, which is
     safe here precisely because they cannot hold focus. (The kit uses
     `aria-disabled` wherever a control CAN hold focus; the carousel's two
     kinds of step button and the reasoning for each are in carousel.ts.)
     They advance a whole number of cards, measured from the layout so the
     step matches whatever `--blocks-product-shelf-per-view` is at this width
     and a card never comes to rest half off the edge.

  THERE IS NO WHEEL LISTENER AND THERE MUST NEVER BE ONE. A shelf that
  captures the wheel to scroll itself sideways is a page the reader cannot
  scroll past. Horizontal input is left entirely to the browser, which already
  handles trackpads, shift+wheel, and touch; `overscroll-behavior-inline:
  contain` in the stylesheet keeps a sideways fling inside the shelf instead
  of letting it chain out into a browser back gesture. There is also no
  autoplay, no timer, and no auto-scroll of any kind — kit policy, on
  DECISIONS-level footing (WCAG 2.2.2).

  NO STRINGS OBJECT, and it is a verified property rather than an omission
  (conventions §6): every word involved is served document text. That includes
  the one sentence this file makes true — see the hint contract below, where
  the extra sentence is READ FROM THE DOCUMENT rather than held in this
  bundle, so a translator owns it exactly like the rest.

  THE MARKUP CONTRACT, in addition to the base class's `data-blocks-scroller`
  and `data-blocks-scroll-hint`:

  - `data-blocks-shelf-track` — the list whose direct children are the cards.
    The reveal walks up to a direct child of THIS element rather than matching
    a card class, so a shelf works with any card markup a consumer puts in it.
  - `data-blocks-shelf-step` — a pointer-only step button, valued "-1" or "1".
  - `data-blocks-scroll-keys` — on the hint span: the sentence that is only
    true once this file is attached ("Home and End jump to its ends."). It is
    APPENDED to the hint's served text on attach and removed again on
    teardown, so a reader whose script never arrives is told about the arrow
    keys, which work without it, and is not told about two keys that would
    scroll the page instead. Conventions §1.2, applied to a sentence.
*/

import { BlocksScrollRegion, revealInline, type ScrollRegionState } from "./scroll-region.ts";
import { prefersReducedMotion } from "./shared.ts";

const TAG_NAME = "blocks-product-shelf";

/*
  Off the DOM (SSR, tests without a DOM) there is no HTMLElement, so
  ./scroll-region's stand-in base is what this extends; the guarded define at
  the foot never runs there. Every file in behaviors/ keeps that property.
*/
export class BlocksProductShelf extends BlocksScrollRegion {
  /** The pointer-only step buttons, or empty when the skin served none. */
  private steps: HTMLButtonElement[] = [];

  /** The hint span and the text the document served in it, so teardown puts
      back the document's sentence rather than this file's. */
  private hint: HTMLElement | null = null;
  private servedHint: string | null = null;

  protected override attach(scroller: HTMLElement, signal: AbortSignal): void {
    const track = this.querySelector<HTMLElement>("[data-blocks-shelf-track]");

    this.steps = Array.from(this.querySelectorAll<HTMLButtonElement>("[data-blocks-shelf-step]"));
    for (const button of this.steps) {
      button.addEventListener(
        "click",
        () => {
          this.step(scroller, track, button.dataset.blocksShelfStep === "-1" ? -1 : 1);
        },
        { signal },
      );
    }

    /*
      THE INLINE REVEAL. `focusin` rather than `focus` because it bubbles:
      what gains focus is a control inside a card, and what has to be brought
      into view is the whole card around it. Walking up to a direct child of
      the track keeps this free of any coupling to a particular card's class.
    */
    if (track !== null) {
      scroller.addEventListener(
        "focusin",
        (event) => {
          const target = event.target;
          if (!(target instanceof Element)) return;
          const item = itemOf(track, target);
          if (item !== null) revealInline(scroller, item, true);
        },
        { signal },
      );
    }

    /*
      HOME AND END, scoped to the shelf's own tab stop. `event.target !==
      scroller` is the scope, not a nicety: inside a card the reader is on an
      ordinary link, and Home there still means the top of the page, which is
      what pressing it while reading a card is asking for. On a shelf with
      nowhere to go the keys are left alone entirely rather than swallowed —
      which is also what keeps this consistent with the tab stop, since a
      shelf with nowhere to go is not focusable in the first place.
    */
    scroller.addEventListener(
      "keydown",
      (event) => {
        if (event.target !== scroller) return;
        if (event.key !== "Home" && event.key !== "End") return;

        const state = scrollRoom(scroller);
        if (!state.scrollable) return;

        event.preventDefault();
        /* The end is `room` in LTR and `-room` in RTL: scrollLeft runs
           negative in a right-to-left scroller, so the far end is the
           negative extreme. Same mapping revealInline uses. */
        const rtl = getComputedStyle(scroller).direction === "rtl";
        const end = rtl ? -state.room : state.room;

        scroller.scrollTo({
          left: event.key === "Home" ? 0 : end,
          /* A LIVE media-query read at the moment of scrolling, never a
             cached boolean (conventions §3). */
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      },
      { signal },
    );

    /*
      THE SENTENCE THAT IS ONLY TRUE NOW. The served hint tells the reader
      about the arrow keys, which a focused scroll container answers with no
      script at all. Home and End do not work until the listener above
      exists, so the sentence describing them is appended here and taken back
      in detach() — the served state is complete and TRUE, and enhancement
      adds a fact rather than a control (conventions §1.2). The text comes
      from the document, so it translates with the page.
    */
    const hint = this.querySelector<HTMLElement>("[data-blocks-scroll-hint]");
    const keys = hint?.dataset.blocksScrollKeys?.trim() ?? "";
    if (hint !== null && keys !== "") {
      this.hint = hint;
      this.servedHint = hint.textContent ?? "";
      hint.textContent = `${this.servedHint.trim()} ${keys}`;
    }
  }

  protected override detach(_scroller: HTMLElement): void {
    if (this.hint !== null && this.servedHint !== null) {
      this.hint.textContent = this.servedHint;
    }
    this.hint = null;
    this.servedHint = null;

    /* The served state is `disabled` on both: a shelf with no script has no
       working step buttons, and the stylesheet keeps them out of sight until
       [data-blocks-ready] anyway. Restoring it means a router that lifts this
       element out and puts it back never flashes two live controls that
       nothing is listening to. */
    for (const button of this.steps) button.disabled = true;
    this.steps = [];
  }

  protected override measured(state: ScrollRegionState): void {
    /*
      Really `disabled`, and the difference from the kit's aria-disabled ends
      is the point: these are aria-hidden pointer-only conveniences that
      cannot hold focus, so disabling one can never drop focus — while an
      aria-disabled refusal here would leave a clickable button that silently
      does nothing. Every card they can reach is reachable without them.
    */
    for (const button of this.steps) {
      const back = button.dataset.blocksShelfStep === "-1";
      button.disabled = !state.scrollable || (back ? state.atStart : state.atEnd);
    }
  }

  /**
   * A whole number of cards per press, measured from the layout rather than
   * assumed, so the step matches whatever `--blocks-product-shelf-per-view`
   * is at this width and a card never comes to rest half off the edge.
   *
   * `offsetLeft` rather than a rect, because it is a layout position and does
   * not move as the shelf scrolls — and the difference between two
   * `offsetLeft`s is signed by the writing direction, so the same arithmetic
   * steps the right way in RTL. Floor of the cards on screen: at 4.4 per view
   * that advances 4 and leaves the fifth, already half read, as the anchor
   * for the next screenful.
   */
  private step(scroller: HTMLElement, track: HTMLElement | null, direction: number): void {
    const [first, second] = track === null ? [] : track.children;
    const stride =
      first instanceof HTMLElement && second instanceof HTMLElement
        ? second.offsetLeft - first.offsetLeft
        : scroller.clientWidth;

    /* `|| 1` guards the degenerate stride of a single-card shelf laid out at
       zero width (a display:none ancestor), where the division would be
       Infinity or NaN and the scroll would go nowhere useful. */
    const perScreen = Math.max(1, Math.floor(scroller.clientWidth / Math.abs(stride) || 1));

    scroller.scrollBy({
      left: direction * perScreen * stride,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }
}

/**
 * The direct child of `track` that contains `node`, or null when the node is
 * not inside one.
 *
 * `closest()` cannot express "the ancestor that is a child of this element"
 * without a selector naming the child, which is the coupling this avoids: the
 * shelf reveals whatever the consumer put on it.
 */
function itemOf(track: HTMLElement, node: Element): HTMLElement | null {
  let current: Element | null = node;
  while (current !== null && current.parentElement !== track) {
    current = current.parentElement;
  }
  return current instanceof HTMLElement ? current : null;
}

/**
 * The scroll room and whether it is worth anything, for the Home/End guard.
 *
 * A local read rather than a call into `overflowState`, because Home/End need
 * `room` at the instant of the keypress and the last measurement may be a
 * resize old. The one-pixel slack is the same number for the same reason
 * (fractional device pixel ratios).
 */
function scrollRoom(scroller: HTMLElement): { room: number; scrollable: boolean } {
  const room = scroller.scrollWidth - scroller.clientWidth;
  return { room, scrollable: room > 1 };
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-product-shelf": BlocksProductShelf;
  }
}

/*
  Guarded, because a component's <script> and a page template's runtime import
  can both pull this module into one page — and duplicate bundles can each
  carry a copy — while customElements.define throws on a second registration
  of the same name. First registrant wins. Off the DOM there is no
  customElements and nothing to define.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) customElements.define(TAG_NAME, BlocksProductShelf);
}

export default BlocksProductShelf;
