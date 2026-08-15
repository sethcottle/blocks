/*
  The rules a product card has to satisfy, in one place, self-contained
  (conventions §8): invariants are build errors with corrective messages, not
  lint warnings.

  THE HEADLINE RULE, and the reason this component exists:

  A CARD THAT DECLARES A MATERIAL CONNECTION AND NAMES NO HOME FOR ITS
  DISCLOSURE DOES NOT BUILD. `relationship="affiliate"`, `"sponsored"` or
  `"gifted"` is a statement that somebody paid, placed, or gave; `disclosedBy`
  is where the sentence that says so to the reader lives — on the enclosing
  shelf, or in the card's own description. There is no default, deliberately:
  the author has to make the statement rather than inherit wording they may
  never have read (DECISIONS 27).

  THE TWO PATHS DIVERGE HERE, and it is the one place they do.

  On the COMPONENT path the card renders no sentence at all, so there is no
  placement to check: what is checked is that a marked card names a home, and
  ProductShelf checks the half of that claim a build can see by scanning its
  own rendered slot.

  On the HAND-WRITTEN MARKDOWN path there is no `disclosedBy` to set, no shelf
  guard to lean on, and no props for anything to read — so the ORIGINAL
  contract still holds there, and assertProductCardMarkup() enforces it over
  the source: a card declaring a relationship prints its own sentence, that
  sentence precedes the link, nothing hides it from either class of reader, it
  is not a bare label, and the link points at it with `aria-describedby`. A
  disclosure a reader meets only after the link has already failed at its only
  job, and on that path the order is a fact about the file rather than about a
  template.

  This is a SHAPE check, not legal advice. The kit can see that a card names a
  home for its disclosure and that the named home exists; on the markdown path
  it can additionally see that a sentence is there, comes first, and is
  reachable. It cannot see whether the sentence is true, whether it is the
  right sentence for a given jurisdiction, or whether the arrangement is
  compensated in a way nobody typed into a prop. Nothing here is a compliance
  guarantee and the doc says so in the same words.

  THE OTHER RULES:

  1. EVERY CARD HAS A NAME. It is the card's heading and, when the card
     links, the link's accessible name. A nameless product is a recommendation
     of nothing.

  2. A CARD LINKS SOMEWHERE THE DOCUMENT CAN REACH, or it does not link at
     all. `javascript:` and `data:` hrefs are refused outright, compared the
     way the URL parser compares them; an entry with no `url` renders as the
     same card with no anchor, so a shelf of unlinkable items is not a row of
     empty promises (the source component's discipline, kept).

  3. THE HOST IS SHOWN TO EVERYONE OR TO NOBODY. `host="show"` renders the
     destination host inside the link, where it joins the accessible name;
     `host="off"` renders it for nobody. There is no third mode, and the
     source's asymmetry — destination information for sighted readers that
     screen reader users never heard — is the defect this resolves
     (DECISIONS.md entry 16, link-list's resolution applied again).

  4. A NEW TAB SAYS SO, in visually hidden document text inside the link
     (WCAG 3.2.5, technique G201), and carries rel="noopener noreferrer".
     New tabs are off by default (WCAG G200).

  5. A DISCLOSURE IS A SENTENCE, NOT A TOKEN — on the markdown path, which is
     the only path where a sentence passes through this file at all. A bare
     "sp", "spon", "collab", "thanks", "ambassador", "#ad" or "sponsored" is
     refused, because the FTC's own guidance names exactly those as the shapes
     ordinary readers do not understand — and so is a disclosure with no
     letters in it at all ("*", "—", "💰", "123"), which says strictly less
     than a bare label does. Write what the connection is. On the component
     path the sentence is the shelf's or the author's own prose, and no build
     anywhere can read prose and tell whether it discloses anything.

  6. A PRICE CARRIES THE DATE IT WAS TRUE. The kit never fetches a price —
     there is no network call anywhere in this component — so a price on a
     card is a number a human typed at some point, and a number with no date
     is a claim. `price` and `priceAsOf` travel together or neither is set.

  Class membership in the markup guard is exact token equality against the
  split class list, never a substring or word-boundary match, so a consumer's
  own `blocks-product-card-note` is somebody else's class rather than a
  miscounted part (DECISIONS.md entry 13's rule, learned in outcome's guard).
*/

/** What the publisher's relationship to the product is, when there is one. */
export type ProductRelationship = "affiliate" | "sponsored" | "gifted";

/** Whether the destination host is rendered inside the link. */
export type ProductCardHost = "show" | "off";

/** Picture above the text, or beside it. */
export type ProductCardLayout = "stacked" | "inline";

/** The heading element the product name is rendered as. `"none"` renders a
    paragraph instead, for a card that must not contribute to the outline. */
export type ProductCardHeadingLevel = 2 | 3 | 4 | 5 | 6 | "none";

/** Every human-readable string the component contributes (conventions §6).
    Zero-JS component, so the surface lives here beside the guards rather
    than in a core behavior (DECISIONS.md entry 16). */
export interface ProductCardStrings {
  /*
    THE THREE DISCLOSURE SENTENCES ARE NO LONGER RENDERED BY ANYTHING. The
    card printed one before DECISIONS 27; now the sentence lives on the shelf
    or in the author's own description, so these survive as wording rather
    than as output — quoted back at the author in the build error that refuses
    a marked card with no `disclosedBy`, and there to be copied into a shelf's
    `disclosure` or a card's `reason`. That error quotes the ENGLISH constant
    below rather than the merged object, so overriding one of these three
    through `strings` changes nothing anybody sees.
  */
  /** For `relationship="affiliate"`: the link earns a commission. */
  disclosureAffiliate: string;
  /** For `relationship="sponsored"`: the placement was paid for. */
  disclosureSponsored: string;
  /** For `relationship="gifted"`: the product arrived free. */
  disclosureGifted: string;
  /**
   * Appended, as visually hidden document text, inside a link that opens a
   * new tab. Leading space included: it joins the accessible name, and a
   * name is a flat string.
   */
  newTab: string;
  /** The note beside a price. `{date}` is replaced with `priceAsOf`; a
      template without it is refused, because a note that drops its date is
      the thing the date exists to prevent. */
  priceAsOf: string;
}

export const PRODUCT_CARD_STRINGS: ProductCardStrings = {
  disclosureAffiliate: "Paid link: if you buy through it, we earn a commission.",
  disclosureSponsored: "Sponsored: the maker paid for this placement.",
  disclosureGifted: "Gifted: the maker provided this product free of charge.",
  newTab: " (opens in a new tab)",
  priceAsOf: "Price checked {date}.",
};

/**
 * Merges caller strings over the defaults, one entry at a time.
 *
 * A plain spread would let an explicit-undefined entry — legal under
 * `Partial<ProductCardStrings>`, and what a template writes when it forwards
 * an optional prop — clobber a default. On this component that would now cost
 * the new-tab announcement or the price's date rather than a disclosure, the
 * defect the rule was written for (DECISIONS.md entry 11, learned in
 * narration); the rule is kit-wide and does not need re-earning per string.
 */
export function mergeProductCardStrings(
  overrides?: Partial<ProductCardStrings>,
): ProductCardStrings {
  const merged: ProductCardStrings = { ...PRODUCT_CARD_STRINGS };
  if (!overrides) return merged;

  for (const key of Object.keys(merged) as (keyof ProductCardStrings)[]) {
    const value = overrides[key];
    if (typeof value === "string") merged[key] = value;
  }

  return merged;
}

/** Which sentence a relationship reaches for. Read by the build error that
    refuses a marked card with no `disclosedBy`, and by productDisclosure
    below; nothing renders from it (see ProductCardStrings). */
const DISCLOSURE_KEY: Record<ProductRelationship, keyof ProductCardStrings> = {
  affiliate: "disclosureAffiliate",
  sponsored: "disclosureSponsored",
  gifted: "disclosureGifted",
};

/**
 * The sentence a relationship reaches for: the author's words when they wrote
 * any, the kit's wording for that relationship otherwise.
 *
 * NOTHING IN THE KIT CALLS THIS SINCE DECISIONS 27. The card renders no
 * sentence, so there is no longer a rendered string for a guard to agree
 * with — the reason it was exported. It is kept because it is still the
 * derivation a template needs the moment it does print one, which is the
 * state every hand-written `.md` card is in, and because it is part of a
 * copied file's public surface: removing it edits consumers' code.
 */
export function productDisclosure(
  relationship: ProductRelationship | undefined,
  disclosure: string | undefined,
  strings: ProductCardStrings,
): string | null {
  if (relationship === undefined) return null;
  if (typeof disclosure === "string" && disclosure.trim() !== "") return disclosure.trim();
  if (typeof disclosure === "string") return disclosure; /* empty: rule 5 refuses it */
  return strings[DISCLOSURE_KEY[relationship]];
}

/**
 * Bare labels the FTC's endorsement guidance names as the shapes ordinary
 * readers do not understand — abbreviations, one-word tags, and thank-yous
 * standing in for a statement of the connection.
 *
 * Compared after lowercasing and dropping every non-letter, so "#Ad", "ad.",
 * and " AD " are one entry. A disclosure that says anything MORE than one of
 * these passes: the rule refuses a token standing alone, not a word appearing
 * in a sentence.
 *
 * That normalisation is ASCII-only, which has one consequence worth stating
 * where the set is: a string with no ASCII letters — "*", "💰", but also a
 * perfectly good Japanese sentence — reduces to the empty token and is not in
 * this set. Both callers therefore run a `\p{L}` test on the RAW string
 * FIRST, which refuses the letterless marks and leaves every non-Latin
 * sentence alone. Adding `""` to this set instead would have refused both.
 */
const BARE_LABELS = new Set([
  "ad",
  "ads",
  "advert",
  "aff",
  "affiliate",
  "affiliatelink",
  "ambassador",
  "collab",
  "collabs",
  "collaboration",
  "gift",
  "gifted",
  "partner",
  "partnership",
  "pr",
  "prsample",
  "sp",
  "spon",
  "sponsor",
  "sponsored",
  "thanks",
  "thankyou",
  "thx",
]);

const COMPONENT = "ProductCard";

/** Frames a build failure so it names the component and the offending card. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. */
  throw new Error([`<${COMPONENT}> (${subject}):`, ...lines].join(" "));
}

/** Schemes that are not destinations. */
const REFUSED_SCHEMES: { scheme: string; why: string[] }[] = [
  {
    scheme: "javascript:",
    why: [
      "A javascript: href is not a link: it does nothing at all in a document served without scripts, which is the state this kit's served HTML is contracted to work in (conventions §1), and it gives a screen reader a link whose destination is unannounceable.",
      "If the card triggers behaviour rather than navigation, it is not a product recommendation and does not belong here.",
    ],
  },
  {
    scheme: "data:",
    why: [
      "A data: href hands the reader a URL bar full of encoded bytes instead of a destination, and most browsers now block top-level navigation to one outright.",
      "Host the page and link to it.",
    ],
  },
];

/** Everything the card was asked to render, as the skin resolved it. */
export interface ProductCardInput {
  /**
   * Where this card's disclosure lives — the sentence above the row
   * (`"shelf"`), or the author's own words in `reason` (`"description"`).
   * Either is a TYPED CLAIM of the same kind as <Video>'s `silent`: see the
   * note at its use below for what checks it and what cannot.
   *
   * THE UNION ON THE NEXT LINE IS STALE, and it is the one thing in this file
   * the skin disagrees with. ProductCard.astro passes `"shelf" |
   * "description"`; `"self"` stopped being a value when the card stopped
   * printing a sentence of its own (DECISIONS 27). Nothing fails in this
   * repository because the check below reads the field for presence only and
   * the playground's typecheck does not reach this directory — but a consumer
   * who typechecks the copy they installed gets an error on `"description"`,
   * so the union is what needs correcting, not this note.
   */
  disclosedBy?: "shelf" | "description";
  heading: unknown;
  url?: unknown;
  reason?: unknown;
  relationship?: unknown;
  /** Accepted and never read: the card has taken no `disclosure` prop since
      DECISIONS 27, and the skin does not pass one. */
  disclosure?: unknown;
  host: unknown;
  newTab: unknown;
  layout: unknown;
  headingLevel: unknown;
  image?: unknown;
  imageAlt?: unknown;
  imageWidth?: unknown;
  imageHeight?: unknown;
  mark?: unknown;
  price?: unknown;
  priceAsOf?: unknown;
  availability?: unknown;
  strings: ProductCardStrings;
}

const RELATIONSHIPS: ProductRelationship[] = ["affiliate", "sponsored", "gifted"];
const HEADING_LEVELS: ProductCardHeadingLevel[] = [2, 3, 4, 5, 6, "none"];

/** A trimmed string, or "" for anything that is not one. */
function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Validates one card's props. Called from ProductCard.astro's frontmatter, so
 * a bad card fails at the file that wrote it (conventions §8).
 */
export function assertProductCard(input: ProductCardInput): void {
  const heading = text(input.heading);
  const subject = heading !== "" ? `heading: ${heading}` : "an unnamed card";

  if (heading === "") {
    fail(subject, [
      "heading is required and cannot be empty.",
      "It is the card's heading and, when the card links, the link's accessible name — a reader working through a link rotor has nothing else to tell one recommendation from another.",
    ]);
  }

  /* ---------------------------------------------------------- destination */

  const rawUrl = input.url;
  const url = text(rawUrl);

  if (rawUrl !== undefined && typeof rawUrl !== "string") {
    fail(subject, ["url must be a string, or omitted entirely for a card that does not link."]);
  }

  if (rawUrl !== undefined && url === "") {
    fail(subject, [
      "url is present but empty.",
      "An <a> with no href is not a link: it drops out of the tab order and out of the accessibility tree's link role, so the card looks clickable and is not. Omit the prop instead — a card with no url renders the same card with no anchor, which is the honest shape for a product you cannot link to.",
    ]);
  }

  if (url !== "") {
    /*
      Normalised the way the URL parser normalises before the comparison, not
      merely trimmed. Per the URL Standard's basic parser — and HTML's step for
      turning an attribute into a URL — ASCII tab, newline, and carriage return
      are REMOVED from the input before the scheme is read, and leading C0/space
      is stripped. So `java&#9;script:alert(1)` reaches the browser as a working
      `javascript:` navigation while `startsWith("javascript:")` on the trimmed
      string sees nothing at all.
    */
    const probe = Array.from(url.toLowerCase())
      .filter((character) => character.charCodeAt(0) > 0x20)
      .join("");

    const scheme = REFUSED_SCHEMES.find((entry) => probe.startsWith(entry.scheme));
    if (scheme) {
      fail(subject, [
        probe === url.toLowerCase()
          ? `url starts with ${scheme.scheme}`
          : `url is "${url}", which the browser's URL parser reads as a ${scheme.scheme} href: tab, newline, and carriage return are removed from a URL before its scheme is read, so whitespace inside one hides nothing.`,
        ...scheme.why,
      ]);
    }
  }

  if (input.host !== "show" && input.host !== "off") {
    fail(subject, [
      `host is "${String(input.host)}"; it must be "show" or "off".`,
      'There is deliberately no third mode that shows the destination host to sighted readers and hides it from assistive technology — either everyone gets it ("show", where it is rendered inside the link and joins the accessible name) or nobody does ("off").',
    ]);
  }

  if (typeof input.newTab !== "boolean") {
    fail(subject, ["newTab must be true or false."]);
  }

  if (input.newTab === true && input.strings.newTab.trim() === "") {
    fail(subject, [
      "this card opens in a new tab and strings.newTab is empty.",
      "A new tab that arrives unannounced is a change of context with no warning: the back button stops working and nothing said why (WCAG 3.2.5, technique G201).",
      'Translate the string — strings={{ newTab: " (s’ouvre dans un nouvel onglet)" }} — or drop newTab and let the link open in place.',
    ]);
  }

  if (input.newTab === true && url === "") {
    fail(subject, [
      "newTab is set on a card that has no url.",
      "There is no link to open in a new tab, so the prop is a promise nothing keeps. Add a url or drop newTab.",
    ]);
  }

  /* --------------------------------------------------------- the shape of
     the card */

  if (!HEADING_LEVELS.includes(input.headingLevel as ProductCardHeadingLevel)) {
    fail(subject, [
      `headingLevel is ${JSON.stringify(input.headingLevel)}; it must be 2, 3, 4, 5, 6, or "none".`,
      'A card must not dictate the page outline, so the level is yours: pick the one that sits under whatever heading introduces the card, or pass "none" to render the name as a paragraph and contribute nothing to the outline.',
    ]);
  }

  if (input.layout !== "stacked" && input.layout !== "inline") {
    fail(subject, [
      `layout is "${String(input.layout)}"; it must be "stacked" or "inline".`,
      'Shelves use "stacked" (the picture above the words); a single card in the middle of an article usually reads better as "inline".',
    ]);
  }

  if (input.reason !== undefined && text(input.reason) === "") {
    fail(subject, [
      "reason is present but empty.",
      "Omit the prop rather than passing a blank string: an empty paragraph is a line of card that says nothing and still takes space in every reader's linear pass.",
    ]);
  }

  if (input.availability !== undefined && text(input.availability) === "") {
    fail(subject, ["availability is present but empty. Omit the prop instead."]);
  }

  /* ------------------------------------------------------------ the plate */

  const image = text(input.image);

  if (input.image !== undefined && image === "") {
    fail(subject, [
      "image is present but empty.",
      "Omit the prop and the card draws its monogram instead — no <img> is emitted at all in that state, so there is no request to fail and no broken-image glyph.",
    ]);
  }

  if (image === "" && input.imageAlt !== undefined) {
    fail(subject, [
      "imageAlt is set on a card with no image.",
      "Alternative text with nothing to be an alternative to is a prop that does nothing. Add the image, or drop the alt.",
    ]);
  }

  const hasWidth = input.imageWidth !== undefined;
  const hasHeight = input.imageHeight !== undefined;
  if (hasWidth !== hasHeight) {
    fail(subject, [
      "imageWidth and imageHeight must be set together.",
      "One without the other tells the browser nothing it can use: an aspect ratio needs both numbers. (Neither is required — the card's picture plate is a fixed shape by CSS, so layout cannot shift whether or not the intrinsic size is known — but a size the browser learns early is strictly better than one it infers.)",
    ]);
  }

  if (input.mark !== undefined && text(input.mark) === "") {
    fail(subject, [
      "mark is present but empty.",
      "The monogram is derived from the name when you omit this prop; an empty override leaves the picture plate blank.",
    ]);
  }

  /* ------------------------------------------------------------- honesty */

  const relationship = input.relationship;

  if (relationship !== undefined && !RELATIONSHIPS.includes(relationship as ProductRelationship)) {
    fail(subject, [
      `relationship is ${JSON.stringify(relationship)}; it must be "affiliate", "sponsored", "gifted", or omitted.`,
      'Omit it only when there is genuinely no material connection to disclose: no commission, no payment, and nothing given. "affiliate" means the link earns a commission; "sponsored" means the placement was paid for; "gifted" means the product arrived free.',
    ]);
  }

  if (relationship === "affiliate" && url === "") {
    fail(subject, [
      'relationship="affiliate" is set on a card with no url.',
      "An affiliate relationship is a fact about a LINK — that following it earns a commission — and this card has no link for it to be a fact about.",
      'Add the url, or use relationship="gifted" or "sponsored" if what you are disclosing is about the product rather than the link.',
    ]);
  }

  /*
    THE CARD NO LONGER PRINTS A DISCLOSURE, so what this guard checks changed
    shape: it used to refuse an empty or wordless SENTENCE, and now it refuses
    a card that does not say WHERE its sentence lives.

    Why the sentence left the card: it was rendered first, above the picture,
    and a shelf of them read as a stack of legal banners with products
    underneath. Worse, it made the row ragged — a disclosed card's plate
    started three lines below an undisclosed one's. The obligation is about
    proximity and unavoidability, and it is met by a line touching the row
    (the shelf's) or by the author's own words in the card's description.
    Neither is fine print; both are adjacent, in reading order, at reading
    size.

    What is REFUSED is silence. A card that declares a material connection and
    names no home for the disclosure is the exact failure this feature exists
    to prevent, so it fails the build rather than rendering a paid link that
    says nothing.

    Neither value can be fully verified from here, and that is stated rather
    than implied:

    - "shelf" is checked by ProductShelf, which scans its own rendered slot
      for members carrying the claim and refuses to build when it declares no
      sentence of its own. What nothing catches is a LONE card claiming shelf
      coverage with no shelf anywhere — Astro has no context API, and this
      function runs while the card renders, before any shelf has seen it.
    - "description" cannot be checked at all. No build can read a sentence and
      tell whether it discloses anything.

    Both are therefore TYPED CLAIMS in the sense <Video>'s `silent` is
    (DECISIONS 12): deliberate, unverifiable, and a real defect when false.
    That is the honest description of them, and it is why saying either one
    has to be an explicit act rather than a default.
  */
  if (relationship !== undefined && input.disclosedBy === undefined) {
    fail(subject, [
      `relationship="${String(relationship)}" is declared and disclosedBy is not set.`,
      "A paid, placed, or gifted recommendation that does not say so is the failure the disclosure exists to prevent, and this card names nowhere the disclosure lives.",
      'Set disclosedBy="shelf" and give the enclosing <ProductShelf> a `disclosure`, or set disclosedBy="description" and write the connection into `reason` in your own words — for example: "' +
        PRODUCT_CARD_STRINGS[DISCLOSURE_KEY[relationship as ProductRelationship]] +
        '"',
      "If there is genuinely no material connection, remove the relationship prop instead.",
    ]);
  }

  /* ------------------------------------------------------------- the price */

  const price = text(input.price);
  const priceAsOf = text(input.priceAsOf);

  if (input.price !== undefined && price === "") {
    fail(subject, ["price is present but empty. Omit the prop instead."]);
  }

  if (price !== "" && priceAsOf === "") {
    fail(subject, [
      "price is set and priceAsOf is not.",
      "This kit never fetches a price — there is no network call anywhere in this component — so a price on a card is a number a human typed at some point, and one with no date is a claim rather than a fact.",
      'Pass the day you checked it: priceAsOf="4 August 2026". It is your string, in your locale, because a kit cannot format a date it did not parse.',
    ]);
  }

  if (priceAsOf !== "" && price === "") {
    fail(subject, [
      "priceAsOf is set and price is not.",
      "The date is a note about a price the card does not show. Add the price, or drop the date.",
    ]);
  }

  if (price !== "" && !input.strings.priceAsOf.includes("{date}")) {
    fail(subject, [
      `strings.priceAsOf is "${input.strings.priceAsOf}" and contains no {date} placeholder.`,
      "The template is what puts the date next to the price; without the placeholder the card prints a note whose whole purpose has been translated away.",
      'Keep the placeholder when you translate: strings={{ priceAsOf: "Prix vérifié le {date}." }}',
    ]);
  }
}

/**
 * The host, without `www.`, for display inside a product link.
 *
 * Returns null for anything that is not an http(s) URL, so a card pointing at
 * a `mailto:` or at a root-relative path renders its name alone rather than a
 * name followed by a confusing hostname. Malformed input returns null too: a
 * component's job when it cannot parse a URL is to say nothing about it, not
 * to guess.
 */
export function displayHost(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * The card's monogram: the initials of the first two words of its name.
 *
 * The empty state a shelf actually lives in — product photography arrives in
 * batches — and a per-item mark rather than one shared placeholder image, so
 * an unphotographed shelf still reads as a row of different things. Ported
 * from the source system's gearMonogram with its behaviour unchanged.
 */
export function productMonogram(name: string): string {
  const [first, second] = name.split(/[^\p{L}\p{N}]+/u).filter((word) => /^\p{L}/u.test(word));

  if (!first) return name.trim().slice(0, 2).toUpperCase();
  if (!second) return first.slice(0, 2).toUpperCase();

  return (first.charAt(0) + second.charAt(0)).toUpperCase();
}

/* --------------------------------------------------------------------------
   DETERMINISTIC IDS

   One counter per build (the figure component's nextFigureId device), which
   kept built HTML byte-stable when the card minted an id for its disclosure
   and pointed the link's aria-describedby at it.

   THE CARD MINTS NOTHING NOW (DECISIONS 27): it has no id-bearing element
   left, and the skin's import of this function is a leftover. It stays for
   the same reason productDisclosure does — it is exported from a file
   consumers copy, and a hand-written card still has to give its disclosure an
   id for the link to point at.
   -------------------------------------------------------------------------- */

let sequence = 0;

/** The next `blocks-product-card-N` id stem. */
export function nextProductCardId(): string {
  sequence += 1;
  return `blocks-product-card-${sequence}`;
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the card markup because no component
   is available to them. Call assertProductCardMarkup(entry.body, file) from
   the page template or content loader; it throws with a corrective message on
   the first violation and is a no-op on a body with no product card, so it is
   safe to run over everything.

   THE PRE-DECISIONS-27 CONTRACT LIVES ON HERE, and only here: a hand-written
   card that declares a relationship carries its own sentence, first,
   reachable, and pointed at by the link. There is no `disclosedBy` to write
   in a `.md` file and no enclosing component to check one against, so the
   alternative to this shape is a paid link with nothing on the page to say
   so. The doc says which form it is documenting at every copy block.

   WHAT THIS DELIBERATELY DOES NOT DO is parse HTML. The checks are counts,
   per-tag attribute reads, and source-ORDER comparisons over a string. Order
   is the one thing a counting guard can see perfectly, and here it is the
   whole of the placement contract — on the component path there is no
   placement left to get wrong.

   Class attributes are matched double-quoted — the shape every documented
   copy block uses — so a hand-rolled single-quoted attribute is simply not
   counted rather than miscounted.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented card snippet — this very
 * markup, quoted in a post about the kit — does not trip the rules on its own
 * examples.
 *
 * Line by line rather than one regex, because a regex for nested and
 * unbalanced fences is unreadable and this is the kind of thing that has to be
 * obviously correct. Content is replaced with blank lines rather than deleted
 * so reported line numbers still point at the real line.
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
      /* The group always exists when the regex matches; index access widens
         to `| undefined` under noUncheckedIndexedAccess, so restate it. */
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

/** One tag with a (double-quoted) class attribute, split into what the checks
    below ask about. */
interface ClassedTag {
  /** Character index of the `<`, for line numbers and order comparisons. */
  index: number;
  /** Tag name, lowercased. */
  tag: string;
  /** Everything between the tag name and the closing `>`. */
  attrs: string;
  /** The class attribute split into its tokens. */
  classes: string[];
}

/**
 * Every tag in the source that carries a class attribute, from one scan.
 *
 * The class attribute must follow whitespace (`\s`), so a `data-class="…"`
 * cannot be misread as a class attribute by matching on its tail. matchAll
 * rather than an exec loop: spec-guaranteed advance past each match and no
 * assignment-in-condition (DECISIONS.md entry 8).
 */
function classedTags(source: string): ClassedTag[] {
  return Array.from(
    source.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*?\sclass\s*=\s*"([^"]*)"[^>]*)>/g),
    (hit) => ({
      index: hit.index,
      tag: (hit[1] ?? "").toLowerCase(),
      attrs: hit[2] ?? "",
      classes: (hit[3] ?? "").split(/\s+/).filter(Boolean),
    }),
  );
}

/**
 * The same attribute string with every quoted VALUE blanked, leaving the
 * names (and their `=`) behind.
 *
 * `attrs` is everything between the tag name and the `>`, values included, so
 * a bare-boolean test like `/\shidden\b/` fires on `style="overflow: hidden"`
 * or `title="never hidden"` and then tells the author to remove an attribute
 * that is not there. Every other test in this file pins a `="value"`, which a
 * quoted value cannot contain, so they read the raw string; only a boolean
 * attribute — a name with nothing after it — needs the values gone first.
 *
 * Both quote styles, because the class-attribute convention documented above
 * (double quotes) constrains what this file COUNTS, not what an author may
 * have written elsewhere in the same tag. Unquoted values need no handling:
 * they cannot contain whitespace, so `data-x=hidden` has an `=` in front of
 * the word rather than a space and never matched.
 */
function attributeNames(attrs: string): string {
  return attrs.replace(/=\s*"[^"]*"/g, "=").replace(/=\s*'[^']*'/g, "=");
}

/**
 * The text of an element, given the index of its opening tag.
 *
 * The tag patterns in this file cannot match a `>` inside an attribute value
 * (`[^>]*` forbids one anywhere in the tag), so the first `>` after the
 * opening `<` really is the end of that tag. From there the text runs to the
 * matching close, and any nested markup is dropped: what is wanted is the
 * string a reader hears, not the markup that painted it.
 */
function textOf(source: string, index: number, closeTag: string): string | null {
  const open = source.indexOf(">", index);
  if (open === -1) return null;

  const close = source.toLowerCase().indexOf(closeTag, open);
  if (close === -1) return null;

  return source
    .slice(open + 1, close)
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const ROOT = "blocks-product-card";
const DISCLOSURE = "blocks-product-card__disclosure";
const LINK = "blocks-product-card__link";
/* A hand-written shelf and the one sentence it prints for its row. Cards under
   it may point at that sentence instead of carrying their own — see rule 1. */
const SHELF = "blocks-product-shelf";
const SHELF_DISCLOSURE = "blocks-product-shelf__disclosure";
const NEW_TAB = "blocks-product-card__new-tab";
const VISUALLY_HIDDEN = "blocks-visually-hidden";

/** The relationships whose links must carry rel="sponsored". */
const PAID = new Set(["affiliate", "sponsored"]);

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Counted rather than parsed — see the section header for what that buys and
 * costs. In `md`, seven checks, all of them about the disclosure except the
 * last two:
 *
 * 1. A card that declares a relationship carries a disclosure element —
 *    declared on the root as `data-blocks-relationship`, OR on the link as
 *    `rel="sponsored"`, because either one is a statement that the link is
 *    paid and only one of them is visible in the source to an author editing
 *    a copied block.
 * 2. The disclosure PRECEDES the card's link in source order.
 * 3. The disclosure is not visually hidden and not `hidden` — a disclosure
 *    only one class of reader gets is the defect, in either direction.
 * 4. The disclosure says something: not empty, not letterless, not a bare
 *    label.
 * 5. The card's link points at the disclosure with `aria-describedby`.
 * 6. A paid link carries `rel="sponsored"`, the machine-readable half.
 * 7. A `target="_blank"` link carries its announcement and `rel="noopener"`.
 *
 * In `mdx`, hand-written card markup is refused outright, because the checks
 * above are the weaker half of the contract: only the component runs the
 * empty-name, refused-scheme, and price-date rules, and an MDX file has the
 * component available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty is
 *               a no-op, so this can run over a whole collection.
 * @param file   What to call the file in the error, e.g.
 *               `src/content/posts/${id}.md` — the message must name the file
 *               to open (conventions §8).
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and points at <ProductCard> instead.
 */
export function assertProductCardMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = classedTags(source);

  if (format === "mdx") {
    const raw = tags.find((hit) =>
      hit.classes.some((cls) => cls === ROOT || cls.startsWith(`${ROOT}__`)),
    );

    if (raw) {
      throw new Error(
        [
          `A product card is written as raw markup in a component file (${file} line ${lineOf(source, raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that the card has a name, that its href is a destination the document can reach, or that a printed price carries the date it was true — those refusals only run inside the component.",
          'Use <ProductCard heading="…" url="…" relationship="affiliate" /> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/product-card.md.",
        ].join(" "),
      );
    }

    return;
  }

  const cards = tags.filter((hit) => hit.classes.includes(ROOT));
  if (cards.length === 0) return;

  for (const [position, card] of cards.entries()) {
    const next = cards[position + 1];
    const boundary = next ? next.index : source.length;
    const within = (hit: ClassedTag): boolean => hit.index > card.index && hit.index < boundary;

    const link = tags.find((hit) => hit.classes.includes(LINK) && within(hit));
    const disclosure = tags.find((hit) => hit.classes.includes(DISCLOSURE) && within(hit));
    const line = lineOf(source, card.index);

    /*
      THE RELATIONSHIP HAS TWO CHANNELS AND EITHER ONE DECLARES IT.

      `data-blocks-relationship` on the root is the one the component emits,
      and it is what the rules below key on — but it paints nothing, so an
      author who copies the doc's block and edits the wrapper drops it without
      anything looking broken, while `rel="sponsored"` stays on the link. Read
      only the root attribute and the headline rule — the one this component
      exists for — is switchable off by deleting an invisible attribute.

      `rel="sponsored"` is not merely derived FROM a relationship: per the HTML
      link types it IS a declaration that the link is paid, addressed to search
      engines. A card that tells a crawler the link is paid and tells the
      reader nothing is the asymmetry this whole component refuses, so the rel
      declares the relationship here too.
    */
    const declared = /\sdata-blocks-relationship\s*=\s*"([^"]*)"/i
      .exec(card.attrs)?.[1]
      ?.trim()
      .toLowerCase();
    const declaredOnRoot = declared !== undefined && declared !== "";
    const paidByRel = link !== undefined && /\srel\s*=\s*"[^"]*\bsponsored\b/i.test(link.attrs);

    const relationship = declaredOnRoot ? declared : paidByRel ? "sponsored" : undefined;

    /* ---- 1. a declared relationship owes a disclosure --------------------- */

    /*
      ONE SENTENCE FOR A HAND-WRITTEN ROW, and unlike the component path this
      claim is CHECKED rather than typed.

      Six affiliate cards in a hand-written shelf owed six copies of the same
      sentence, which is the noise DECISIONS 25 removed from the component
      path and left behind here. A card may now point at its shelf's sentence
      with data-blocks-disclosed-by="shelf" — the same attribute the component
      stamps.

      What makes this stronger here than there: the component's version is a
      typed claim nothing can verify from inside the card, because Astro has
      no context API and the card renders before any shelf sees it. This
      function holds the WHOLE document as one string, so it can check that
      the shelf the card sits in really does print a sentence, and refuse the
      claim when it does not.

      Shelf extent is bounded by the CLOSING tag, which is the one part of
      this that cannot be done by counting alone. The first version bounded it
      by the next shelf ROOT, and a standalone card sitting AFTER a disclosed
      shelf then inherited that shelf's sentence: there was no next root, so
      the span ran to the end of the document and swallowed it. Caught by
      writing that exact case as a test and expecting a refusal.

      The sentence may sit either side of the cards: `disclosurePlacement`
      defaults to below, so an index test that assumed "before" would reject
      the default shape.
    */
    const coveredByShelf = (): boolean => {
      const shelfStart = tags
        .filter((hit) => hit.classes.includes(SHELF) && hit.index < card.index)
        .pop();
      if (shelfStart === undefined) return false;

      const closed = source.indexOf("</blocks-product-shelf", shelfStart.index);
      /* No closing tag is malformed markup, not an open-ended shelf: refuse
         rather than extend coverage over the rest of the document. */
      if (closed === -1 || card.index > closed) return false;

      return tags.some(
        (hit) =>
          hit.classes.includes(SHELF_DISCLOSURE) &&
          hit.index > shelfStart.index &&
          hit.index < closed,
      );
    };

    const claimsShelf = /\sdata-blocks-disclosed-by\s*=\s*"shelf"/i.test(card.attrs);

    if (relationship !== undefined && disclosure === undefined && claimsShelf) {
      if (coveredByShelf()) continue;
      throw new Error(
        [
          `A product card sets data-blocks-disclosed-by="shelf" and is not in a shelf that prints one (${file} line ${line}).`,
          "The card is pointing at a sentence that is not on the page, which leaves a paid, placed, or gifted recommendation disclosed by nothing at all.",
          `Add a <p class="${SHELF_DISCLOSURE}"> inside the enclosing <blocks-product-shelf>, or drop data-blocks-disclosed-by and give this card its own disclosure.`,
        ].join(" "),
      );
    }

    if (relationship !== undefined && disclosure === undefined) {
      throw new Error(
        [
          declaredOnRoot
            ? `A product card declares data-blocks-relationship="${relationship}" and carries no disclosure (${file} line ${line}).`
            : `A product card's link carries rel="sponsored", which declares a paid link, and the card carries no disclosure (${file} line ${line}).`,
          "A paid, placed, or gifted recommendation that does not say so is the failure the disclosure exists to prevent — and this is the one rule the component refuses outright rather than warning about.",
          `Add it as the FIRST element inside the card: <p class="${DISCLOSURE}" data-blocks-part="product-card-disclosure" id="…">Paid link: if you buy through it, we earn a commission.</p>`,
          ...(declaredOnRoot
            ? []
            : [
                'Put data-blocks-relationship="sponsored" (or "affiliate") on the card root alongside it, so the visible half and the machine-readable half of the claim come from one fact.',
              ]),
          "See docs/components/product-card.md for the full copy block.",
        ].join(" "),
      );
    }

    if (disclosure !== undefined) {
      /* ---- 2. it precedes the link ------------------------------------- */

      if (link !== undefined && disclosure.index > link.index) {
        throw new Error(
          [
            `A product card's disclosure comes after its link (${file} line ${lineOf(source, disclosure.index)}).`,
            "A disclosure a reader meets only after they have already followed the link has failed at its only job: the FTC's clear-and-conspicuous standard is about proximity and unavoidability, not presence, and the reader has to be able to take in the disclosure and the link together.",
            "Move the disclosure to the top of the card, before the picture and before the link.",
          ].join(" "),
        );
      }

      /* ---- 3. everyone can reach it ------------------------------------ */

      if (disclosure.classes.includes(VISUALLY_HIDDEN)) {
        throw new Error(
          [
            `A product card's disclosure is visually hidden (${file} line ${lineOf(source, disclosure.index)}).`,
            "A disclosure only screen reader users get is not a disclosure, in the same way one only sighted readers get is not: it has to be difficult to miss for everyone.",
            `Remove ${VISUALLY_HIDDEN} from the disclosure's class list.`,
          ].join(" "),
        );
      }

      /* Read off the attribute NAMES, not the whole attribute string: this
         is the file's one bare-boolean test, and a value like
         `style="overflow: hidden"` or `title="never hidden"` contains the
         word after a space (see attributeNames). `\s` before the name is
         what keeps `aria-hidden` and `data-hidden` out of it — the character
         in front of "hidden" there is a dash, not whitespace — and the
         lookahead is what keeps `data-hiddenness` out: a boolean attribute
         ends at whitespace, at `=`, at the self-closing slash, or at the end
         of the tag. `hidden="until-found"` still matches, on purpose: a
         disclosure the reader has to find is still a disclosure they can
         miss. aria-hidden="true" is refused on its own line below — same
         failure, different mechanism. */
      if (/\shidden(?=[\s=/]|$)/i.test(attributeNames(disclosure.attrs))) {
        throw new Error(
          [
            `A product card's disclosure carries the hidden attribute (${file} line ${lineOf(source, disclosure.index)}).`,
            "[hidden] takes it out of the page and out of the accessibility tree, which leaves a card that declares a paid relationship and discloses it to nobody.",
            "Remove the attribute.",
          ].join(" "),
        );
      }

      if (/\saria-hidden\s*=\s*"true"/i.test(disclosure.attrs)) {
        throw new Error(
          [
            `A product card's disclosure is aria-hidden (${file} line ${lineOf(source, disclosure.index)}).`,
            "That is the sighted-readers-only half of the same defect the visually-hidden case is: the sentence is painted for some readers and removed from the accessibility tree for the rest.",
            'Remove aria-hidden="true" from the disclosure.',
          ].join(" "),
        );
      }

      /* ---- 4. it says something ---------------------------------------- */

      const shown = textOf(source, disclosure.index, `</${disclosure.tag}>`) ?? "";
      const token = shown.toLowerCase().replace(/[^a-z]/g, "");

      if (shown === "") {
        throw new Error(
          [
            `A product card's disclosure is empty (${file} line ${lineOf(source, disclosure.index)}).`,
            "An empty element passes a presence check and tells the reader nothing.",
            'Write the sentence: "Paid link: if you buy through it, we earn a commission."',
          ].join(" "),
        );
      }

      /* Ahead of the BARE_LABELS lookup and tested on the raw text, for the
         reason recorded beside that set: the normalisation reduces "*" and
         "💰" to the same empty token a Japanese sentence reduces to, so the
         letterless case has to be caught before it and by a different test.
         Same rule the component path runs. */
      if (!/\p{L}/u.test(shown)) {
        throw new Error(
          [
            `A product card's disclosure is "${shown}", which contains no words (${file} line ${lineOf(source, disclosure.index)}).`,
            "An asterisk, a dagger, an emoji or a bare number is a mark the reader has to decode rather than a statement of the connection — the same failure as an empty disclosure, which this guard refuses outright on the line above.",
            'Write the sentence: "Paid link: if you buy through it, we earn a commission."',
            "(This is a shape check, not legal advice — see docs/components/product-card.md.)",
          ].join(" "),
        );
      }

      if (BARE_LABELS.has(token)) {
        throw new Error(
          [
            `A product card's disclosure is "${shown}", which is a label rather than a statement (${file} line ${lineOf(source, disclosure.index)}).`,
            "The FTC's endorsement guidance names exactly these shapes — abbreviations like sp and spon, one-word tags, and thank-yous — as the ones ordinary readers do not understand.",
            'Say what the connection is: "Paid link: if you buy through it, we earn a commission."',
            "(This is a shape check, not legal advice — see docs/components/product-card.md.)",
          ].join(" "),
        );
      }

      /* ---- 5. the link points at it ------------------------------------ */

      if (link !== undefined) {
        const id = /\sid\s*=\s*"([^"]*)"/i.exec(disclosure.attrs)?.[1]?.trim() ?? "";
        const describedBy = /\saria-describedby\s*=\s*"([^"]*)"/i.exec(link.attrs)?.[1] ?? "";
        const ids = describedBy.split(/\s+/).filter(Boolean);

        if (id === "" || !ids.includes(id)) {
          throw new Error(
            [
              `A product card's link does not point at its disclosure (${file} line ${lineOf(source, link.index)}).`,
              "Reading order puts the disclosure first, which is what a reader going through the page linearly needs — but a reader who arrives at the link by tabbing, or through a link rotor, skipped everything before it. aria-describedby is what brings the sentence with them.",
              `Give the disclosure an id and point the link at it: <p class="${DISCLOSURE}" id="card-1-disclosure"> … <a class="${LINK}" aria-describedby="card-1-disclosure" …>.`,
            ].join(" "),
          );
        }
      }
    }

    /* ---- 6. a paid link is machine-readable ----------------------------- */

    /* `!paidByRel` rather than a second copy of the same regex — which also
       makes it structurally impossible for this rule to fire against a
       relationship the rel itself declared. */
    if (link !== undefined && relationship !== undefined && PAID.has(relationship) && !paidByRel) {
      throw new Error(
        [
          `A product card declares data-blocks-relationship="${relationship}" and its link has no rel="sponsored" (${file} line ${lineOf(source, link.index)}).`,
          'rel="sponsored" is the machine-readable half of the same disclosure, derived from the same fact, so the two cannot disagree — and search engines are told what readers were told.',
          'Write it as rel="sponsored" (adding noopener noreferrer if the link opens a new tab).',
        ].join(" "),
      );
    }

    /* ---- 7. a new tab announces itself ---------------------------------- */

    if (link !== undefined && /\starget\s*=\s*"_blank"/i.test(link.attrs)) {
      const announcement = tags.find((hit) => hit.classes.includes(NEW_TAB) && within(hit));

      if (announcement === undefined) {
        throw new Error(
          [
            `A product card's link opens in a new tab and does not say so (${file} line ${lineOf(source, link.index)}).`,
            "A new tab that arrives unannounced is a change of context with no warning: the back button stops working and nothing said why (WCAG 3.2.5, technique G201).",
            `Add <span class="${NEW_TAB} ${VISUALLY_HIDDEN}" data-blocks-part="product-card-new-tab"> (opens in a new tab)</span> inside the link, or drop target="_blank".`,
          ].join(" "),
        );
      }

      if (!/\srel\s*=\s*"[^"]*\bnoopener\b/i.test(link.attrs)) {
        throw new Error(
          [
            `A product card's link opens a new tab without rel="noopener" (${file} line ${lineOf(source, link.index)}).`,
            "The opened page gets a handle on the window that opened it and can navigate it out from under the reader — a change of context nobody asked for, and the harder one to recover from because the original tab is no longer where it was.",
            'Write it as rel="noopener noreferrer" (with sponsored in front for a paid link).',
          ].join(" "),
        );
      }
    }
  }
}
