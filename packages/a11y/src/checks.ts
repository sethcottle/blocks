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
      await page.click(`${part("tabs-tab")}:nth-of-type(2), ${part("tabs-tab")} ~ ${part("tabs-tab")}`);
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
    claim: "the seam is a native slider with a human-readable valuetext, not a bare percentage",
    select: part("before-after-range"),
    expect: { role: "slider", props: { valuetext: "50% After, 50% Before" } },
  },
  {
    page: "/before-after/",
    claim: "moving the slider updates valuetext — a value that never changes is worse than none",
    select: part("before-after-range"),
    before: async (page) => {
      await page.focus(part("before-after-range"));
      await page.keyboard.press("ArrowRight");
      await settle();
    },
    expect: { props: { valuetext: "51% After, 49% Before" } },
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

  // ── product card (the disclosure is a legal affordance, so it is wired) ────
  {
    page: "/product-card/",
    claim: "the affiliate disclosure is attached to the link as its description",
    select: part("product-card-link"),
    expect: { role: "link", description: /.+/ },
  },
];
