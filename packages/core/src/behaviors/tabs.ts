/*
  The behaviour behind <blocks-tabs>, and the reason there is a runtime at all
  when the disclosure next door has none.

  WHAT THIS SCRIPT ADDS, stated as subtraction rather than as construction: a
  <blocks-tabs> is already a correct, readable, complete piece of a document
  before this file loads. It is a run of <section class="blocks-tabs__panel">,
  each opening with a real heading, all of them visible, in source order. That
  is not a degraded mode, it is the same content the tabs show, laid out the
  way a printed page would lay it out. This script REPLACES that arrangement
  with a picker, and it can only ever remove a heading it has already copied
  into a tab.

  So there is no <div role="tablist"> in the served HTML, and there is no
  `hidden` attribute waiting to be lifted off a panel. That shape is what makes
  the no-JavaScript answer honest rather than merely claimed (conventions §1):
  with the script blocked, still in flight, or failed on a bad network, nothing
  was ever hidden, so nothing has to be recovered.

  IT IS SPECIFICALLY NOT `@media (scripting: enabled)`. That media query is
  supported now and would collapse the panels before the script arrives, which
  would remove the flash of the full list that this design accepts. It answers
  the wrong question. "Scripting is enabled" is true of a browser whose network
  dropped the bundle, whose CSP refused it, or whose extension broke it, and in
  every one of those cases the CSS would have deleted content that nothing was
  ever going to bring back. The flash is a cosmetic cost paid once; that is a
  content deletion bug. The attribute this script sets, [data-blocks-ready], is
  the only thing the stylesheet acts on, and only the script can set it.

  A CUSTOM ELEMENT, not a querySelectorAll loop at module scope, and in a kit
  that must survive client-side routers that is a requirement rather than a
  preference (conventions §5). A view-transition router — Astro's
  <ClientRouter /> is the one this was built against — swaps the document body
  rather than reloading it, and a bundled module runs once per document and
  does not run again after the swap. A module-scope loop would therefore
  upgrade the tab sets on whichever page first loaded it and none on any page
  reached afterwards, which is a bug that never appears on a hard refresh and
  always appears to a reader who arrived by clicking a link. connectedCallback
  fires on whatever the swap inserted, every time, with no astro:page-load
  wiring and no re-entrancy flag — which is why this file needs onPageLoad()
  from ./shared for nothing: the platform's own upgrade machinery is the
  init-on-swap mechanism, and it cannot be forgotten because it cannot be
  opted out of.

  It is also what lets a components-free authoring path (plain `.md`) be
  honest, because <blocks-tabs> is plain HTML and a post writes exactly what a
  component-rendered page emits.

  NO STRINGS OBJECT, and that is a verified property rather than an omission
  (conventions §6 requires every hardcoded UI string to be overridable; this
  file satisfies it by containing none). Every human-readable string in the
  upgraded widget comes out of the served document: the tab names are the
  panel headings' own text, and the tablist's accessible name is the author's
  `label` attribute. There is no announcement, no fallback label, and no key
  hint for a translator to override, so there is nothing to put in a strings
  option — a translated document produces a translated widget with no extra
  wiring.

  ---------------------------------------------------------------------------
  THE KEYBOARD MODEL, and the one decision everything else follows from.

  ACTIVATION FOLLOWS FOCUS. An arrow key moves the tab stop and shows that
  panel in the same step. There is no Enter to confirm.

  The usual justification is latency, and it applies: every panel is already in
  the document, so selecting one is two `hidden` writes and no layout the
  browser was not going to do anyway. APG's condition for automatic activation
  ("if panels can be displayed instantly") is met literally.

  The better justification is a correctness one. Under manual activation the
  FOCUSED tab and the SELECTED tab are two different facts that drift apart by
  design, so `aria-selected` and the roving tabindex have to be maintained
  separately, and the classic failure is exactly there: code updates the pair
  that changed, leaves the old selected tab at tabindex 0, and the group now
  has two tab stops in it. Under automatic activation the two facts are one
  fact. `select()` below is the only function that writes either of them and it
  writes both, so they cannot disagree.

  A carousel is the pattern where manual activation wins instead, and the
  difference is worth recording so nobody "fixes" this to match: a carousel
  announces its selection through a live region ("image 4 of 9"), so
  selecting-on-arrow would spam a reader passing over three thumbnails to
  reach a fourth. Nothing here announces. The panel is simply shown, and a
  screen reader reads the tab it is focused on either way.

  ARROWS WRAP. A carousel is an ordered sequence, so "there is nothing before
  the first image" is information worth keeping. A tab set is a set of
  alternatives — iOS and Android and web — and none of them is first in any
  sense a reader would care about. Under automatic activation a non-wrapping
  arrow at the end of the row is also a keypress that changes nothing at all,
  which reads as a dead key rather than as an edge.

  Home and End jump to the ends. ArrowUp and ArrowDown are deliberately left
  alone: this row is horizontal, and swallowing the vertical keys would stop
  the page scrolling from inside a component sitting in the middle of an
  article.

  THE ARROWS SWAP IN A RIGHT-TO-LEFT SET, because ArrowRight names a place on
  the screen rather than a place in the sequence, and in RTL the place on the
  screen to the right of tab n is tab n MINUS one. This is APG's own rule for
  a horizontal tablist, and it is the mapping the platform already uses for
  every inline widget it owns: measured in Chrome on the RTL fixture, a native
  <input type="range"> at 77 answered ArrowRight with 76 and three ArrowLefts
  with 79. A tab row that stepped the other way would be the only inline
  control on an RTL page moving against its own arrows. Home and End are
  UNCHANGED and must stay so: they mean first and last in the sequence, which
  is the reading order in both directions.

  The direction is read from the LIST's own computed style at the moment of
  the press — never cached, never taken from the document (conventions §11.2).
  `dir` is settable on any subtree, and this kit's whole premise is components
  living inside somebody else's article: one quoted paragraph in the other
  direction is an ordinary editorial page, and a snapshot taken in
  connectedCallback would answer for the document rather than for this row.

  Enter and Space are not handled here and must not be. Each tab is a real
  <button>, so the browser turns both into a click, and the click listener
  selects. Under automatic activation the tab is already selected by the time
  it can be pressed, so the press is a no-op, which is the correct behaviour
  rather than a gap.

  ---------------------------------------------------------------------------
  FIND-IN-PAGE, the one capability this port adds over the source it came
  from. Hidden panels are hidden with `hidden="until-found"` rather than the
  bare boolean (conventions §1), so Ctrl/Cmd-F and fragment navigation can
  still reach the two panels that are not showing. When the browser finds a
  match inside one, it fires `beforematch` at the hidden region and lifts the
  attribute itself; the handler below runs select() for that panel so the tab
  row, the roving tabindex, and the previously shown panel all follow — the
  reader lands on a tab set that agrees with what the browser just revealed,
  not on a widget whose state machine was bypassed. Focus is deliberately not
  moved: the reader is mid-search, and yanking focus would pull the search
  UI out from under them.

  In engines that have not shipped until-found, the attribute is simply a
  boolean `hidden` with an ignored value — same display: none, no beforematch,
  nothing lost but the search reach. The panel HEADINGS stay plainly `hidden`
  on purpose: their text lives on, verbatim, in the visible tabs, so
  find-in-page loses nothing by not reaching them — and revealing one via
  until-found would print the same word twice, once as a control and once as
  structure.

  ---------------------------------------------------------------------------
  WHAT THIS FILE READS THAT IT DOES NOT OWN, which is the one thing a tab set
  cannot answer alone: whether a panel's contents are already focusable. A
  panel holds a whole slab of document — a code fence whose scroller
  `scroll-region.ts` promotes and demotes with the viewport, a figure
  `lightbox.ts` puts a trigger button inside — so the answer is a live fact
  about other components' work, not a property of the markup. It is therefore
  asked at every write (see wantsStop) and re-asked whenever the panels change
  under this element (see the MutationObserver). It is never cached; the
  version of this file that cached it shipped a shown panel with no tab stop
  and no focusable descendant on the kit's own /markdown/ page.
*/

import { windowRegistry } from "./shared";

/*
  Anything that already takes focus on its own, which is the question APG says
  to ask before making a panel focusable.

  `[tabindex]` is what catches highlighted code fences, and it is the reason
  this list is a query rather than a hand written set of tag names: a
  highlighted fence renders as <pre tabindex="0" role="group"> so that its
  horizontal scroller can be reached from a keyboard at all, and a panel
  wrapping one does not need a second tab stop in front of it. `summary` is
  here because a <details> is focusable through its summary rather than as an
  element.

  This selector is a cheap PRE-FILTER, not the answer — see `inTabOrder` below
  for the half of the question a selector cannot ask.
*/
const FOCUSABLE = [
  "a[href]",
  "area[href]",
  "button",
  "input",
  "select",
  "textarea",
  "iframe",
  "object",
  "embed",
  "summary",
  "audio[controls]",
  "video[controls]",
  "[contenteditable]",
  "[tabindex]",
].join(",");

/**
 * Whether a matched element is actually IN THE TAB ORDER.
 *
 * The selector above cannot ask this, and the difference is not academic:
 * `tabindex="-1"` means *programmatically focusable and deliberately out of
 * the tab sequence*, and a bare `[tabindex]` matches it. APG's rule is about
 * the tab sequence — "make the panel focusable when nothing inside it is
 * already reachable by Tab" — so counting a `-1` as focusable withdraws the
 * panel's own stop and leaves the reader with no way into it at all.
 *
 * The kit mints exactly that markup: `table-of-contents.ts` stamps
 * `tabindex="-1"` on every heading it spies, anywhere in the document
 * (conventions §11.4), so a TOC row pointing into a tab panel used to take
 * that panel out of the keyboard order — the §11.5 composition, and the same
 * page finding 2.1 is about. Markdown pipelines that make headings
 * skip-link targets do the same thing, and so does any author writing
 * `<h2 tabindex="-1">`.
 *
 * `HTMLElement.tabIndex` is the platform's own answer, so it also settles the
 * cases a selector would need a second rule for: an invalid `tabindex=""`
 * (reports -1, not tabbable) and a natively focusable control that was taken
 * out of the order with `tabindex="-1"`.
 */
function inTabOrder(node: Element): boolean {
  return node instanceof HTMLElement && node.tabIndex >= 0;
}

const TAG_NAME = "blocks-tabs";

/*
  A counter rather than crypto.randomUUID(): the ids only have to be unique
  within a document, a counter guarantees that absolutely, and the values stay
  stable and readable in a debugger.

  Keyed on window through windowRegistry rather than held in module scope
  (conventions §5): two copies of core can share one page — a site bundle plus
  an island bundle, or two majors during a migration — and while the guarded
  define below means only one copy's class upgrades elements, the counter is
  the state that must stay a single sequence no matter which copy is asked,
  or a future second registrant could mint an id the first already spent.
*/
const idSequence = windowRegistry<string, number>("blocks-tabs/id-sequence");

function nextGroup(): string {
  const next = (idSequence.get("next") ?? 0) + 1;
  idSequence.set("next", next);
  return `${TAG_NAME}-${next}`;
}

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time — which would
  make this module unsafe to import from code that also runs server-side, a
  property every file in behaviors/ keeps (see ./shared). The stand-in base is
  never instantiated there: connectedCallback only exists in a browser, and
  the guarded define below never runs without `customElements`.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined"
    ? (class {} as unknown as typeof HTMLElement)
    : HTMLElement;

export class BlocksTabs extends BaseElement {
  connectedCallback(): void {
    /* connectedCallback fires again if the element is ever moved in the DOM,
       and upgrading twice would build a second tablist in front of the first.
       The ready attribute is the re-entrancy gate as well as the CSS gate.
       (Timing note: this module is ESM, and module scripts are deferred by
       spec, so on first parse the element's subtree is always complete before
       the define below can upgrade it; router swaps insert complete subtrees
       by construction.) */
    if (this.hasAttribute("data-blocks-ready")) return;

    /* `:scope >` and not a bare descendant query. A panel can legitimately
       contain another <blocks-tabs> one day, and a descendant query would hand
       this set the inner set's panels and wire a tab to a panel it does not
       own. */
    const panels = Array.from(
      this.querySelectorAll<HTMLElement>(":scope > .blocks-tabs__panel"),
    );

    /*
      Every bail out below leaves the document exactly as it was served, which
      is a complete and readable one. That is the whole reason this can afford
      to be strict: the failure mode of refusing to upgrade is a set of headed
      sections, and the failure mode of upgrading anyway is a picker with an
      unnamed button in it or a tab wired to nothing.

      The build guards in the Astro skin's guards.ts refuse all three of these
      cases already, so reaching one here means the markup was hand edited
      past them.
    */
    if (panels.length < 2) return;

    const setName = (this.getAttribute("label") ?? "").trim();
    if (!setName) return;

    const headings = panels.map((panel) =>
      panel.querySelector<HTMLElement>(":scope > .blocks-tabs__heading"),
    );
    const names = headings.map((heading) => heading?.textContent?.trim() ?? "");
    if (names.some((name) => name === "")) return;

    const group = nextGroup();

    /* Ids first, so the tabs below can point at panels that already have one.
       An id the author wrote is kept: a fragment link into a panel is a link
       somebody may already have shared, and renaming its target would break it
       silently. */
    panels.forEach((panel, index) => {
      if (!panel.id) panel.id = `${group}-panel-${index}`;
    });

    const list = document.createElement("div");
    list.className = "blocks-tabs__list";
    list.setAttribute("data-blocks-part", "tabs-list");
    list.setAttribute("role", "tablist");
    /*
      The set's own name, which is the question a tablist answers and a heading
      cannot: the reader is told they are choosing a platform rather than told
      the word "iOS" three times. This is the one place the kit's
      "visually-hidden text over aria-label" preference (conventions §5) does
      not apply: the tabs themselves ARE the visible text of this group, so a
      name rendered as document text would print the question above its own
      answers. `aria-orientation` is not set, because horizontal is a
      tablist's implicit value and restating a default is one more attribute
      that can rot.
    */
    list.setAttribute("aria-label", setName);

    const tabs = panels.map((panel, index) => {
      const tab = document.createElement("button");
      /* Inside an <article>, so without this it is a submit button the moment
         anything on the page grows a <form> around it. */
      tab.type = "button";
      tab.className = "blocks-tabs__tab";
      tab.setAttribute("data-blocks-part", "tabs-tab");
      tab.id = `${group}-tab-${index}`;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panel.id);
      tab.setAttribute("aria-selected", String(index === 0));
      /* The roving tabindex. Exactly one 0 in the group, so Tab enters the row
         once and the arrows move within it. */
      tab.tabIndex = index === 0 ? 0 : -1;
      /* textContent rather than innerHTML. The name came out of the document,
         but it came out as a string, and putting a string back as markup is
         how a component becomes an injection point for its own content.
         (The `?? ""` is for the type system only — names and panels are the
         same length by construction and every name was checked non-empty.) */
      tab.textContent = names[index] ?? "";
      list.append(tab);
      return tab;
    });

    let current = 0;

    /*
      WHICH PANELS THIS FILE MAY WRITE A TABINDEX ON, which is a different
      question from whether one is wanted. The skin emits no panel tabindex at
      all (DECISIONS 15), so one in the served markup is the author's own
      answer for hand-written or pipeline-generated HTML, and overwriting it
      would be this file editing a document it did not author. Asked once,
      because it is a fact about the SERVED document and nothing here changes
      it.
    */
    const ownsStop = panels.map((panel) => !panel.hasAttribute("tabindex"));

    /*
      WHETHER A PANEL WANTS A TAB STOP OF ITS OWN — APG's rule: make a panel
      focusable only when nothing inside it already is (see FOCUSABLE above for
      what counts, and why a highlighted code fence is the case that motivates
      it).

      ASKED LIVE, EVERY TIME, and never cached. This used to be one
      `panels.map()` at enhance time above a comment claiming "the answer
      cannot go stale here because a panel's contents do not change". The
      contents do not, but the ANSWER does, because two other behaviours in
      this kit rewrite exactly the attribute FOCUSABLE tests for, milliseconds
      after this element attaches and at any time afterwards:

        - `scroll-region.ts` REMOVES the `tabindex` (and the role) a served
          `<pre tabindex="0" role="group">` carries, the moment the fence has
          nothing left to scroll — which is a fact about the reader's viewport,
          font size and zoom, so it flips on resize while a panel is showing.
        - `lightbox.ts` ADDS a `<button>` inside any
          `.blocks-figure[data-zoom]` in the document when it enhances.

      Both compositions ship on this kit's own /markdown/ page, where each of
      three tab panels holds a `<blocks-prose-pre>` whose served `<pre>` is a
      tab stop. Frozen, the demotion of that fence left the shown panel with no
      stop of its own AND no focusable descendant — the state APG's rule exists
      to prevent — and the lightbox direction left it with both, the "empty
      stop in front of the thing the reader was tabbing towards" the comment in
      the forEach below says it avoids. One querySelector, on a subtree the
      browser is laying out anyway, buys the answer being true.
    */
    const wantsStop = (panel: HTMLElement): boolean => {
      /* Bails at the first element that is genuinely in the tab order, which
         in the case this rule exists for (a fence at tabindex="0") is the
         first match. See inTabOrder for why the selector alone is the wrong
         answer. */
      for (const node of panel.querySelectorAll(FOCUSABLE)) {
        if (inTabOrder(node)) return false;
      }
      return true;
    };

    /*
      THE ONE WRITER of a panel's tabindex, so the stop cannot be left behind
      on a panel that is no longer showing (DECISIONS 15) — the reason the rove
      exists at all is that `hidden="until-found"` is not `display: none`: the
      element still generates a box and stays focusable, so a panel left at
      tabindex="0" while hidden is a live tab stop with a zero-height box and
      nothing a reader can reach inside it. Measured before the rove existed,
      Chrome 148 on the playground's tabs page: tabbing off the first tab row
      landed on all three hidden panels (656x0 each) on the way down.

      The two directions are deliberately NOT symmetrical. A stop is granted
      only to a panel that is shown AND currently wants one; it is withdrawn
      from every panel that is not both, whatever the predicate says now —
      because the predicate may have flipped since the stop was granted, and a
      stale `true` is the defect above.

      NOTHING IS WRITTEN THAT IS ALREADY WRITTEN. Setting an attribute to the
      value it already holds still produces a mutation record and still dirties
      the accessibility tree, and the observer below reacts to mutations — an
      unguarded write here would be a loop. It is the same guard, for the same
      reason, that `scroll-region.ts` states above its own `promoted` check.
    */
    const setPanelStop = (index: number, shown: boolean): void => {
      const panel = panels[index];
      if (panel === undefined || ownsStop[index] !== true) return;

      const held = panel.getAttribute("tabindex");

      if (shown && wantsStop(panel)) {
        if (held !== "0") panel.tabIndex = 0;
        return;
      }

      /* Downgraded to -1 rather than removed outright: a reader can be focused
         ON the panel at the moment it is put away (until-found leaves the
         element itself focusable), and removing the attribute would drop them
         to <body>. Only ever touches a stop this file wrote — the guard above
         is the served document's, and a panel that never had one is left
         exactly as served. */
      if (held !== null && held !== "-1") panel.tabIndex = -1;
    };

    const select = (index: number, moveFocus: boolean): void => {
      /*
        One function writes `aria-selected`, the tabs' roving tabindex, the
        panels' roving tabindex, and `hidden`, for both the tab being left and
        the tab being entered. Under automatic activation the selected tab and
        the focused tab are the same tab, so there is no second code path that
        could leave the two out of step and put a second tabindex="0" in the
        row — and the panel stop rides the same write, so it cannot be left
        behind on a panel that is no longer showing.

        The undefined guards exist for noUncheckedIndexedAccess: every index
        that reaches here came from indexOf or modulo arithmetic over these
        same arrays, so they cannot fire.
      */
      const nextTab = tabs[index];
      const nextPanel = panels[index];
      if (nextTab === undefined || nextPanel === undefined) return;

      if (index !== current) {
        const prevTab = tabs[current];
        const prevPanel = panels[current];
        if (prevTab !== undefined && prevPanel !== undefined) {
          prevTab.setAttribute("aria-selected", "false");
          prevTab.tabIndex = -1;
          /* until-found rather than bare hidden, so the panel being put away
             stays reachable by find-in-page — see the header. setAttribute
             because the `hidden` IDL property can only write the boolean
             form. */
          prevPanel.setAttribute("hidden", "until-found");
          /* THE PANEL STOP ROVES WITH THE SELECTION — see setPanelStop for
             why hiding a panel is not enough to take it out of the tab
             order. */
          setPanelStop(current, false);
        }

        nextTab.setAttribute("aria-selected", "true");
        nextTab.tabIndex = 0;
        nextPanel.removeAttribute("hidden");
        setPanelStop(index, true);

        current = index;
      }

      /* A pointer press focuses the button itself, so only the keyboard path
         asks for this. Calling it on click would be harmless and would also
         make it unclear which path is responsible. */
      if (moveFocus) nextTab.focus();
    };

    panels.forEach((panel, index) => {
      const tab = tabs[index];
      if (tab === undefined) return; // Type-system guard; same length by construction.

      panel.setAttribute("role", "tabpanel");
      /* Named by its tab, which is the visible word for it. The heading is
         hidden below precisely because this replaces it. */
      panel.setAttribute("aria-labelledby", tab.id);

      /*
        A tab stop on the panel ONLY when nothing inside it already has one
        (wantsStop above), and only on the panel currently SHOWN. The first
        half is APG's rule, worth following exactly rather than applying
        unconditionally: a panel holding a code fence already has a tab stop
        (the fence's own, which exists so its scroller is reachable), and
        adding a second one in front of it puts an empty stop between the tabs
        and the thing the reader was tabbing towards. The second half is the
        rove setPanelStop maintains — exactly one panel in this set is ever in
        the tab order, for the reason recorded there.
      */
      setPanelStop(index, index === 0);

      if (index !== 0) panel.setAttribute("hidden", "until-found");

      /* The heading has been copied into a tab, so it is now the same word
         printed twice, once as a control and once as structure. The control is
         the one that can be operated. Bare boolean hidden, not until-found —
         the header explains why the heading must not be searchable. */
      const heading = headings[index];
      if (heading) heading.hidden = true;

      /*
        Find-in-page revealed this panel: the browser fires beforematch at the
        hidden region and lifts the `hidden` attribute itself. select() brings
        the rest of the state machine along — aria-selected, the roving
        tabindex, and the panel that was showing — so the widget agrees with
        what the reader can now see. No focus move: they are mid-search.
        Engines without until-found never fire this, and the listener is
        inert.
      */
      panel.addEventListener("beforematch", () => select(index, false));
    });

    /* Before the first panel: the picker is above the thing it picks, so the
       reading order of the accessibility tree and the visual order are the
       same order, and neither had to be corrected with CSS. */
    this.prepend(list);

    list.addEventListener("keydown", (event) => {
      const index = tabs.indexOf(event.target as HTMLButtonElement);
      if (index < 0) return;

      /* Live, and from the row itself — see THE ARROWS SWAP in the header. */
      const rtl = getComputedStyle(list).direction === "rtl";
      const after = (index + 1) % tabs.length;
      const before = (index - 1 + tabs.length) % tabs.length;

      let next: number;

      switch (event.key) {
        case "ArrowRight":
          next = rtl ? before : after;
          break;
        case "ArrowLeft":
          next = rtl ? after : before;
          break;
        /* Home and End are the sequence's ends, not the screen's, so they do
           not swap: the first tab is the first tab in either direction. */
        case "Home":
          next = 0;
          break;
        case "End":
          next = tabs.length - 1;
          break;
        default:
          return;
      }

      /* Only for the four keys that were handled. Home and End would otherwise
         scroll the document out from under a reader who was choosing a tab. */
      event.preventDefault();
      select(next, true);
    });

    list.addEventListener("click", (event) => {
      const tab = (event.target as HTMLElement).closest<HTMLButtonElement>(".blocks-tabs__tab");
      if (!tab) return;

      const index = tabs.indexOf(tab);
      if (index < 0) return;

      select(index, false);
    });

    /*
      THE OTHER HALF OF THE LIVE PREDICATE: the changes that happen between tab
      changes, which includes the most important one of all — the first frame.

      A tab change re-asks the question by itself. Nothing else does, and the
      answer moves without one:

        - AT STARTUP. This element and the `<blocks-prose-pre>` inside its
          panel both upgrade during the same parse, but scroll-region's first
          measurement lands on a ResizeObserver callback, AFTER this
          connectedCallback has returned. So a panel whose fence does not
          overflow is measured as "already focusable" here and demoted a moment
          later — and the panel every reader sees first is the one left with no
          stop. Verified in Chrome on the /markdown/ fixture: the shown panel
          reported `tabindex=null` with no focusable descendant at load.
        - ON RESIZE, when a fence crosses its overflow threshold under a
          reader's zoom or font size.
        - ON A LATE ENHANCEMENT, when `lightbox.ts` puts a trigger button
          inside a figure, or a consumer's island renders a control.

      A MutationObserver rather than a cross-component event, and that is a
      deliberate choice against the obvious one. An event would need every
      neighbour to remember to dispatch it — a contract enforced by nothing,
      which is how the frozen snapshot got written in the first place — and it
      still could not fix the startup case without scroll-region choosing to
      participate. Watching the panels answers all three from inside this file,
      for any source of change, including a consumer's own script that this kit
      will never know about.

      Cheap by construction, and synchronous on purpose. The platform already
      coalesces: a MutationObserver callback is delivered once per microtask
      checkpoint with the whole batch of records, so a neighbour writing an
      attribute every scroll frame costs one callback per frame, not one per
      write — the same rate a requestAnimationFrame wrapper would give, without
      making a correctness fix depend on the tab being painted (a background
      tab does not run animation frames). Each callback is one query that bails
      at the first element in the tab order, and setPanelStop writes only on a
      real change, so the steady state produces no mutations at all — which is
      what keeps this observer out of its own callback.
    */
    const observer = new MutationObserver(() => {
      setPanelStop(current, true);
    });
    observer.observe(this, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["tabindex", "href", "contenteditable", "controls"],
    });

    /* Last, and the only thing the stylesheet reads. Until this line the
       served document is what the reader has, and it is a correct one. */
    this.setAttribute("data-blocks-ready", "");
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-tabs": BlocksTabs;
  }
}

/*
  Guarded, because an Astro component's <script> and a post template's runtime
  import can both pull this module into one page — and duplicate bundles can
  each carry a copy — while customElements.define throws on a second
  registration of the same name. First registrant wins; the id sequence above
  is shared through the window registry either way. Off the DOM there is no
  customElements and nothing to define.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksTabs);
  }
}

export default BlocksTabs;
