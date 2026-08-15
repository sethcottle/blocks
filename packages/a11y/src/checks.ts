/*
  THE CHECKS.

  Ordered by the roadmap's AT priority — the components with the most
  interaction surface first, because that is where a computed tree can be
  wrong in a way no amount of reading the source reveals: a state that is set
  once and never updated, a control that leaves the tree when it is disabled,
  a name that is correct at rest and stale after the first interaction.

  A check asserts only what a doc actually claims. Where a claim is about a
  TRANSITION, the check drives the transition — the rest state of a state
  machine is the easy half and the half that already works.
*/

import type { Check } from "./harness.ts";

/*
  WHICH COMPONENT EACH DEMO PAGE SPEAKS FOR.

  Coverage is asserted against docs/components/*.md, so a component added
  without a check fails the run rather than quietly sitting unaudited — the
  failure mode of every audit suite that is not itself audited. Most pages map
  to their own name; the exceptions are real (the lightbox has no page of its
  own because it only exists attached to a figure or a gallery).
*/
export const COVERS: Record<string, string[]> = {
  "/figure/": ["figure", "lightbox"],
};

const part = (name: string) => `[data-blocks-part="${name}"]`;

/** Give the behaviour a frame to write its state back before the tree is read. */
const settle = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export const CHECKS: Check[] = [
  // ── disclosure ────────────────────────────────────────────────────────────
  {
    page: "/disclosure/",
    claim: "a closed disclosure exposes expanded=false",
    select: part("disclosure-summary"),
    expect: { props: { expanded: false } },
  },
  {
    page: "/disclosure/",
    claim: "opening a disclosure updates expanded on the SAME element the user activated",
    select: part("disclosure-summary"),
    before: async (page) => {
      await page.click(part("disclosure-summary"));
      await settle();
    },
    expect: { props: { expanded: true } },
  },

  // ── tabs ──────────────────────────────────────────────────────────────────
  {
    page: "/tabs/",
    claim: "the built tablist carries the set's label as its accessible name",
    select: part("tabs-list"),
    expect: { role: "tablist", name: "Platform" },
  },
  {
    page: "/tabs/",
    claim: "the first tab is selected at rest and the second is not",
    select: part("tabs-tab"),
    nth: 1,
    expect: { role: "tab", props: { selected: false } },
  },
  {
    page: "/tabs/",
    claim: "activating a tab moves aria-selected off the old tab, not just onto the new one",
    select: part("tabs-tab"),
    nth: 0,
    before: async (page) => {
      await page.click(
        `${part("tabs-tab")}:nth-of-type(2), ${part("tabs-tab")} ~ ${part("tabs-tab")}`,
      );
      await settle();
    },
    expect: { props: { selected: false } },
  },
  {
    page: "/tabs/",
    claim: "the shown panel is a tabpanel named by its own tab",
    select: part("tabs-panel"),
    expect: { role: "tabpanel", name: "iOS" },
  },

  // ── carousel ──────────────────────────────────────────────────────────────
  {
    page: "/carousel/",
    claim: "the carousel is a group with a roledescription, not a bare region",
    select: part("carousel"),
    expect: { role: "group", props: { roledescription: "carousel" } },
  },
  {
    page: "/carousel/",
    claim: "Previous is disabled on the first slide",
    select: part("carousel-step"),
    nth: 0,
    expect: { role: "button", name: "Previous image", props: { disabled: true } },
  },
  {
    page: "/carousel/",
    /* `disabled: null`, not `false`: an enabled control has no disabled
       property in the tree at all, and asserting false here fails on a
       component that is behaving correctly. */
    claim: "advancing re-enables Previous — the end states are not one-way",
    select: part("carousel-step"),
    nth: 0,
    before: async (page) => {
      await page.click(`${part("carousel-step")}:last-of-type`);
      await settle(400);
    },
    expect: { props: { disabled: null } },
  },

  // ── before / after ────────────────────────────────────────────────────────
  {
    page: "/before-after/",
    /*
      THE ROLE AND THE NAME ARE TREE CLAIMS. THE VALUETEXT IS NOT — AND IT
      WAS, until Chrome 152 (2026-08).

      Chrome ≤151 folded aria-valuetext into ui::AXNodeData's kValue, and
      kValue is the one attribute DevTools serialises as the protocol's
      `valuetext` property (inspector_type_builder_helper.cc,
      FillWidgetProperties). Chrome 152 gave aria-valuetext its own
      ax::mojom StringAttribute, kAriaValueText; the protocol still reads
      kValue, so CDP now reports the control's raw value — "50" for this
      range input, and the empty string for a div[role=slider], which has no
      value of its own to fall back to. Read back off both binaries on
      identical markup, so it is the browser that changed and not this page:

        Chrome 150.0.7871.24  input[type=range] → "50% After, 50% Before"
                              div[role=slider]  → "50% After, 50% Before"
        Chrome 152.0.7977.42  input[type=range] → "50"
                              div[role=slider]  → ""

      The platform mappings that feed JAWS, NVDA and VoiceOver read the new
      attribute, so this is the protocol going stale rather than an engine
      dropping the value — but this harness has no channel but the protocol,
      so the grammar moves to the attribute channel, exactly as aria-current
      did. That proves the component AUTHORS it (server-rendered, then
      repainted); that Chrome exposes it is layer 2's to confirm. CI installs
      chrome@stable deliberately (ci.yml), so pinning back to 151 would only
      hide this until the next runner image.
    */
    claim:
      "the seam is a native slider named for what it does, with a human-readable valuetext rather than a bare percentage (valuetext markup-only — CDP stopped serialising it in Chrome 152)",
    select: part("before-after-range"),
    expect: { role: "slider", name: "Reveal the redesigned dashboard" },
    attrs: { "aria-valuetext": "50% After, 50% Before" },
  },
  {
    page: "/before-after/",
    /* Markup, for the reason above — but the claim survives it intact: a
       repaint that never runs leaves the served 50% in place, and this asserts
       the value the runtime wrote after a real key press. */
    claim:
      "moving the slider updates valuetext — a value that never changes is worse than none (markup only)",
    select: part("before-after-range"),
    before: async (page) => {
      await page.focus(part("before-after-range"));
      await page.keyboard.press("ArrowRight");
      await settle();
    },
    attrs: { "aria-valuetext": "51% After, 49% Before" },
  },

  // ── narration ─────────────────────────────────────────────────────────────
  {
    page: "/narration/",
    claim: "the play button names the ACTION and carries the keyboard hint as its description",
    select: part("narration-play"),
    expect: {
      role: "button",
      name: "Play narration",
      description: /space bar plays and pauses/,
    },
  },

  // ── embed façade ──────────────────────────────────────────────────────────
  {
    page: "/embed/",
    claim: "the façade's control says what loading it will do, and where",
    select: part("embed-control"),
    expect: { role: "button", name: /^Load .+ on this page$/ },
  },
  {
    page: "/embed/",
    claim: "the escape hatch is a link that declares the new tab in its own name",
    select: part("embed-escape"),
    expect: { role: "link", name: /\(opens in a new tab\)$/ },
  },

  // ── figure / lightbox ─────────────────────────────────────────────────────
  {
    page: "/figure/",
    claim: "the zoom trigger names the action AND the picture, so it is unique in a list of links",
    select: part("lightbox-trigger"),
    expect: { role: "button", name: /^Enlarge\. .+/ },
  },
  {
    page: "/figure/",
    claim: "opening the lightbox puts a named dialog in the tree",
    select: part("lightbox-dialog"),
    before: async (page) => {
      await page.click(part("lightbox-trigger"));
      await settle(400);
    },
    expect: { role: "dialog", name: /.+/ },
  },

  // ── footnote preview ──────────────────────────────────────────────────────
  {
    page: "/footnote-preview/",
    claim: "a footnote reference is a link named for the footnote, not for the digit",
    select: part("footnote-preview-ref"),
    expect: { role: "link", name: "Footnote 1" },
  },
  {
    page: "/footnote-preview/",
    claim: "the back-reference names where it returns to",
    select: part("footnote-preview-backref"),
    expect: { role: "link", name: /^Back to reference/ },
  },

  // ── annotated image ───────────────────────────────────────────────────────
  /*
    A marker is a LINK, not a button — "navigation, never a toggle"
    (docs/components/annotated-image.md). Written as `button` first, this check
    failed, and the failure was the check's, not the component's. Recording it
    here because the mistake is the instructive one: an expectation invented
    from what a control looks like will contradict a component that chose its
    semantics deliberately, and the harness cannot tell the two apart. Write
    checks from the doc's claims.
  */
  {
    page: "/annotated-image/",
    claim: "a marker is a fragment link with a short name and its note as description-by-reference",
    select: part("annotated-image-marker"),
    expect: { role: "link", name: /.+/, description: /.+/ },
  },

  // ── playground ────────────────────────────────────────────────────────────
  {
    page: "/playground/",
    claim: "the language switch is a tablist whose first pane is selected",
    select: part("playground-lang"),
    expect: { role: "tab", props: { selected: true } },
  },

  /*
    THE CARD PRINTS NO DISCLOSURE OF ITS OWN (DECISIONS 27), so the claim that
    used to live here — "the disclosure is the link's aria-describedby target"
    — is no longer true and this suite caught it the first run after the
    change, which is the whole point of the coverage guard.

    What the doc claims NOW is the accessible name: the product and its
    destination host and nothing else, so a link rotor meets a phrase rather
    than the paragraph a whole-card anchor would concatenate. That survives
    the card being the hit area, which is the part worth checking.
  */
  {
    page: "/product-card/",
    claim:
      "the link's accessible name is the product and its host and nothing else, even though the whole card is the hit area",
    select: part("product-card-link"),
    expect: { role: "link", name: /^[^.]+ [a-z0-9.-]+\.[a-z]{2,}$/ },
  },
  {
    page: "/product-card/",
    claim:
      "no card prints a disclosure of its own — the sentence lives on the shelf or in the description",
    select: part("product-card-disclosure"),
    count: 0,
  },
  // ── breadcrumbs ───────────────────────────────────────────────────────────
  {
    page: "/breadcrumbs/",
    claim:
      "the trail is a navigation landmark named by document text, wrapping real list semantics",
    select: part("breadcrumbs"),
    expect: { role: "navigation", name: /.+/ },
  },
  {
    page: "/breadcrumbs/",
    /* MARKUP, NOT TREE. No CDP call serialises aria-current, so this proves
       the attribute is authored — not that Chrome exposed it. The screen
       reader half of this claim is layer 2's. */
    claim:
      "the current page is a span carrying aria-current=page, never a self-link (markup only — the tree cannot see aria-current)",
    select: part("breadcrumbs-current"),
    attrs: { "aria-current": "page", href: null },
  },

  // ── page nav ──────────────────────────────────────────────────────────────
  {
    page: "/page-nav/",
    claim: "the landmark is named by document text and never renders hollow",
    select: part("page-nav"),
    expect: { role: "navigation", name: /.+/ },
  },

  // ── table of contents ─────────────────────────────────────────────────────
  {
    page: "/table-of-contents/",
    claim: "the panel is a navigation landmark whose name is its visible label",
    select: part("table-of-contents-panel"),
    expect: { role: "navigation", name: /.+/ },
  },
  {
    page: "/table-of-contents/",
    claim: "nothing is current until a section is actually in view",
    select: `${part("table-of-contents-link")}[aria-current]`,
    count: 0,
  },
  {
    page: "/table-of-contents/",
    /* The failure this claim exists to prevent is TWO rows marked current, so
       the assertion has to be a count. A single-element check cannot see it. */
    claim: "scrolling marks exactly one row current — never two (markup only)",
    select: `${part("table-of-contents-link")}[aria-current="location"]`,
    count: 1,
    before: async (page) => {
      await page.evaluate(() => document.querySelector("#rail-brief")?.scrollIntoView());
      await settle(600);
    },
  },

  // ── link list ─────────────────────────────────────────────────────────────
  {
    page: "/link-list/",
    claim: "every row is a real link inside a real list",
    select: part("link-list"),
    expect: { role: "list" },
  },
  {
    page: "/link-list/",
    claim:
      "the destination host is read by everyone — it is part of the link's own name, not hidden from AT",
    select: part("link-list-link"),
    expect: { role: "link", name: /chromewebstore\.google\.com$/ },
  },

  // ── meta list ─────────────────────────────────────────────────────────────
  {
    page: "/meta-list/",
    claim: "a term is a real dt, so its value is associated rather than merely adjacent",
    select: part("meta-list-term"),
    expect: { role: "term" },
  },
  {
    page: "/meta-list/",
    claim: "an icon term keeps its word as document text and hides only the glyph",
    select: part("meta-list-icon"),
    expect: { hiddenFromAt: true },
  },

  // ── pull quote ────────────────────────────────────────────────────────────
  {
    page: "/pull-quote/",
    claim: "the quotation is a blockquote — a reader meets a quotation, not a styled paragraph",
    select: part("pull-quote-quote"),
    expect: { role: "blockquote" },
  },

  // ── callout ───────────────────────────────────────────────────────────────
  {
    page: "/callout/",
    claim: "the variant mark is decoration and stays out of the tree; the word carries the meaning",
    select: part("callout-mark"),
    expect: { hiddenFromAt: true },
  },
  {
    page: "/callout/",
    /* Not `hiddenFromAt` — a callout's TEXT must reach AT; what must not
       happen is a landmark or a role announcement wrapping it. So the
       assertion is on the absence of a role attribute, and on the text
       staying reachable. */
    claim: "a callout adds no landmark or role noise — it is a container, not an announcement",
    select: part("callout"),
    attrs: { role: null, "aria-label": null },
    expect: { hiddenFromAt: false },
  },

  // ── call to action ────────────────────────────────────────────────────────
  {
    page: "/call-to-action/",
    /* `:first-of-type` does NOT mean "the first one on the page" — it matches
       every element that is first of its type among ITS siblings, so this
       counted the controls of all nine cards at once. Scoped with :has() to
       the one card the claim is about, and to the LINK variant: the form
       variant legitimately holds a field and a submit. */
    claim:
      "a link card holds exactly one focusable control, so AT meets a short name rather than the whole card",
    select: `${part("call-to-action")}:has(${part("call-to-action-action")}):first-child :is(a, button, input, select, textarea)`,
    count: 1,
  },
  {
    page: "/call-to-action/",
    claim: "the destination host is inside the control's own accessible name",
    select: part("call-to-action-action"),
    expect: { role: "link", name: /\(example\.com\)$/ },
  },
  {
    page: "/call-to-action/",
    claim: "the heading level is the prop's, not an invented one",
    select: part("call-to-action-heading"),
    expect: { role: "heading", props: { level: 3 } },
  },

  // ── outcome ───────────────────────────────────────────────────────────────
  {
    page: "/outcome/",
    claim:
      "the value and its basis are one sentence — no nested control, heading or region splits the claim",
    select: `${part("outcome")}:first-of-type :is(a, button, h1, h2, h3, h4, h5, h6, [role])`,
    count: 0,
  },
  {
    page: "/outcome/",
    /* Chrome folds a <p> away as "uninteresting" and exposes its text through
       StaticText children, so asserting a distinct paragraph object would fail
       on correct markup. What the claim is actually about is that the sentence
       reaches AT whole and holds no separate labelled parts. */
    claim:
      "the outcome reaches AT as one paragraph of text with no separately-named parts inside it",
    select: part("outcome"),
    expect: { role: "paragraph", hiddenFromAt: false },
  },

  // ── gallery ───────────────────────────────────────────────────────────────
  {
    page: "/gallery/",
    claim: "a captioned group is a real figure, so the caption names the whole set",
    select: part("gallery"),
    expect: { role: "figure" },
  },

  // ── prose ─────────────────────────────────────────────────────────────────
  {
    page: "/prose/",
    claim: "a data table is named by its own caption, not by an aria-label",
    select: part("prose-table-table"),
    expect: { role: "table", name: /.+/ },
  },
  {
    page: "/prose/",
    /* The first prose-link on the page is an INTERNAL one, which correctly
       carries no announcement — the claim is about the opt-in external. */
    claim: "an opt-in new tab is announced in text, not signalled by the mark alone",
    select: `${part("prose-link")}[target="_blank"]`,
    expect: { role: "link", name: /\(opens in a new tab\)$/ },
  },

  // ── product shelf ─────────────────────────────────────────────────────────
  {
    page: "/product-shelf/",
    /* The WCAG 2.1.1 repair a shelf needs: most cards on it are not links, so
       without this the scroller is unreachable by keyboard. It is in the
       SERVED html, which is why the claim is about markup as well as tree. */
    claim: "the scroll viewport is a focusable, named, described group in the served HTML",
    select: part("product-shelf-viewport"),
    expect: { role: "group", name: /.+/, description: /.+/, props: { focusable: true } },
  },

  // ── video ─────────────────────────────────────────────────────────────────
  {
    page: "/video/",
    claim: "the video carries a mandatory accessible name and never an autoplay attribute",
    select: part("video-media"),
    attrs: { autoplay: null },
    expect: { name: /.+/ },
  },

  // ── subscribe ─────────────────────────────────────────────────────────────
  {
    page: "/subscribe/",
    claim: "the email field is a real labelled textbox with the right type and autocomplete",
    select: part("subscribe-input"),
    attrs: { type: "email", autocomplete: "email", inputmode: "email" },
    expect: { role: "textbox", name: /.+/ },
  },
  {
    page: "/subscribe/",
    claim: "the submit button is never disabled — it is not the error channel",
    select: part("subscribe-submit"),
    expect: { role: "button", name: /.+/, props: { disabled: null } },
  },
  {
    page: "/subscribe/",
    claim: "the form-level outcome has one served polite live region waiting for it",
    select: part("subscribe-status"),
    expect: { props: { live: "polite" } },
  },
];
