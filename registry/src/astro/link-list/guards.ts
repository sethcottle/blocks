/*
  The rules a link list has to satisfy, in one place, self-contained
  (conventions §8): accessibility invariants are build errors with corrective
  messages, not lint warnings.

  WHAT IS GUARANTEED, and why each one refuses to build rather than warn:

  1. EVERY LINK HAS A LABEL. A row whose only text is a hostname is a link
     named "github.com", which tells a reader scanning a link rotor nothing
     about which of the six rows it is. Empty labels are refused rather than
     rendered blank.

  2. EVERY LINK GOES SOMEWHERE THE DOCUMENT CAN REACH. `javascript:` and
     `data:` hrefs are refused outright: the first does nothing at all in a
     document served without scripts — which is the state this kit's served
     HTML is contracted to work in (conventions §1) — and the second hands a
     reader a URL bar full of base64 instead of a destination. Neither is a
     link; both are a control wearing a link's clothes.

  3. A LINK THAT OPENS A NEW TAB SAYS SO. When `newTab` is on anywhere in the
     list, the announcement string must be non-empty, because an unannounced
     new tab is the change-of-context failure the announcement exists to
     prevent (WCAG 3.2.5, technique G201): the back button stops working and
     nothing said why. A translator may reword it; nobody may empty it.

  4. A PROP THAT WOULD BE SILENTLY IGNORED IS AN ERROR — an empty
     `labelledBy`, an unknown `host` mode.

  5. A RENDERED HOST CANNOT DISAGREE WITH THE HREF. On the component path
     this is structural: the host is derived from the URL by displayHost()
     and there is no way to author one. The hand-written path has no such
     luxury — the author types the hostname — so the markup guard reads it
     back and compares it to the row's href. This matters more since the host
     joined the accessible name: a row reading "Documentation
     docs.example.com" that actually points at a mirror now asserts the wrong
     destination to EVERY reader, not only to the sighted ones.

  WHAT THIS DELIBERATELY DOES NOT DO is parse HTML in the markdown-side
  guard. The checks there are counts and per-tag attribute reads over a
  source string. The cost is stated plainly: the counting half can tell you a
  body has six links and only five labels, and it cannot tell you which of
  the six is bare. The message says so and names the file, which is enough to
  find it in a file that is being edited by the person reading the error.
  (For the same reason, class attributes are matched double-quoted — the
  shape every documented copy block uses — so a hand-rolled single-quoted
  attribute is simply not counted rather than miscounted.)

  Class membership is exact token equality against the split class list,
  never a substring or word-boundary match, so a consumer's own
  `blocks-link-list-note` is somebody else's class rather than a miscounted
  part (DECISIONS entry 13's rule, learned in outcome's guard).
*/

/** Whether the destination host is rendered beside the label. */
export type LinkListHost = "show" | "off";

/** One row. Mirrored in LinkList.astro's Props. */
export interface LinkListItem {
  /** What the row says. This is the link's name; it must name a destination. */
  label: string;
  /** Where it goes. Absolute, root-relative, or a fragment. */
  url: string;
  /** Sorts to the top of the list. Order is the channel; see LinkList.astro. */
  primary?: boolean;
  /** Overrides the list's `newTab` for this row only. */
  newTab?: boolean;
  /**
   * The name of a slot holding a mark to draw at the row's leading edge — a
   * platform glyph beside "Download for macOS", a product mark beside a
   * store link. The kit ships no icon set and never will (an icon set is a
   * dependency and a trademark question), so the author passes the SVG:
   *
   *   links={[{ label: "Download for macOS", url: "…", icon: "macos" }]}
   *   <svg slot="macos" …>…</svg>
   *
   * The mark is DECORATION and is rendered aria-hidden: the row's meaning
   * is its label, which already says the platform. A glyph with no word
   * beside it is not a legal shape here — the guard refuses a row whose
   * icon slot is empty, exactly as meta-list does.
   */
  icon?: string;
}

/** Every human-readable string the component contributes (conventions §6). */
export interface LinkListStrings {
  /**
   * Appended, as visually hidden document text, inside any link that opens a
   * new tab. Leading space included: it joins the accessible name, and a
   * name is a flat string.
   */
  newTab: string;
}

export const LINK_LIST_STRINGS: LinkListStrings = {
  newTab: " (opens in a new tab)",
};

/**
 * Merges caller strings over the defaults, one entry at a time.
 *
 * A plain spread would let an explicit-undefined entry — legal under
 * Partial<LinkListStrings>, and what a template writes when it forwards an
 * optional prop — clobber a default and render a new-tab link with no
 * announcement at all (DECISIONS entry 11, learned in narration).
 */
export function mergeLinkListStrings(overrides?: Partial<LinkListStrings>): LinkListStrings {
  const merged: LinkListStrings = { ...LINK_LIST_STRINGS };
  if (!overrides) return merged;

  for (const key of Object.keys(merged) as (keyof LinkListStrings)[]) {
    const value = overrides[key];
    if (typeof value === "string") merged[key] = value;
  }

  return merged;
}

const COMPONENT = "LinkList";

/** Frames a build failure so it names the component and the offending row. */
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
      "If the row triggers behaviour rather than navigation, it is a <button> and does not belong in a list of destinations.",
    ],
  },
  {
    scheme: "data:",
    why: [
      "A data: href hands the reader a URL bar full of encoded bytes instead of a destination, and most browsers now block top-level navigation to one outright.",
      "Host the file and link to it.",
    ],
  },
];

/**
 * Validates the rows, the shared options they depend on, and nothing else.
 *
 * @param links    The rows, in author order (sorting happens after).
 * @param options  The list-level settings a row can inherit or override.
 */
export function assertLinkList(
  links: LinkListItem[],
  options: { newTab: boolean; host: unknown; labelledBy?: string; strings: LinkListStrings },
): void {
  if (!Array.isArray(links)) {
    fail("links", [
      "links must be an array of { label, url } rows.",
      "An empty array is fine — the component then renders nothing at all.",
    ]);
  }

  if (options.host !== "show" && options.host !== "off") {
    fail("host", [
      `host is "${String(options.host)}"; it must be "show" or "off".`,
      'There is deliberately no third mode that shows the host to sighted readers and hides it from assistive technology — that asymmetry is the thing this component was extracted to remove. Either everyone gets the host ("show") or nobody does ("off").',
    ]);
  }

  if (options.labelledBy !== undefined) {
    if (typeof options.labelledBy !== "string" || options.labelledBy.trim() === "") {
      fail("labelledBy", [
        "labelledBy must be the id of a visible element that names this list, and cannot be empty.",
        'Point it at the heading you already wrote: <h2 id="where-it-lives">Where it lives</h2> … <LinkList labelledBy="where-it-lives" … />.',
        "aria-labelledby pointing at nothing leaves the list unnamed, which is the state you get by omitting the prop anyway.",
      ]);
    }
  }

  let anyNewTab = false;

  links.forEach((link, index) => {
    const label = typeof link?.label === "string" ? link.label.trim() : "";
    const subject = label ? `label: ${label}` : `link ${index + 1}`;

    if (!label) {
      fail(subject, [
        "label is required and cannot be empty.",
        "The label is the link's accessible name and the only thing in the row that says where it goes: a row named by its hostname alone tells a reader working through a link rotor nothing about which destination it is.",
        'Name the destination in words — "Source on GitHub", "Chrome Web Store".',
      ]);
    }

    const url = typeof link.url === "string" ? link.url.trim() : "";

    if (!url) {
      fail(subject, [
        "url is required and cannot be empty.",
        "An <a> with no href is not a link: it drops out of the tab order and out of the accessibility tree's link role, so the row becomes text that looks clickable.",
      ]);
    }

    /*
      Normalised the way the URL parser normalises before the comparison, not
      merely trimmed. Per the URL Standard's basic parser — and HTML's step
      for turning an attribute into a URL — ASCII tab, newline, and carriage
      return are REMOVED from the input before the scheme is read, and leading
      C0/space is stripped. So `java&#9;script:alert(1)` reaches the browser
      as a working `javascript:` navigation while `startsWith("javascript:")`
      on the trimmed string sees nothing at all. Refusing these outright is
      contract (rule 2 in this file's header), so the check has to see what
      the parser sees: every character at or below U+0020 comes out of the
      probe. Built by code point rather than by a character class of literal
      control characters, which is unreadable and lints as a mistake. The
      message quotes what the author actually wrote when the two differ,
      because that is the string they have to find in their file.
    */
    const probe = Array.from(url.toLowerCase())
      .filter((character) => character.charCodeAt(0) > 0x20)
      .join("");

    const scheme = REFUSED_SCHEMES.find((entry) => probe.startsWith(entry.scheme));
    if (scheme) {
      fail(subject, [
        probe === url.toLowerCase()
          ? `url starts with ${scheme.scheme}`
          : `url is "${link.url}", which the browser's URL parser reads as a ${scheme.scheme} href: tab, newline, and carriage return are removed from a URL before its scheme is read, so whitespace inside one hides nothing.`,
        ...scheme.why,
      ]);
    }

    if (link.primary !== undefined && typeof link.primary !== "boolean") {
      fail(subject, ["primary must be true or false."]);
    }

    if (link.newTab !== undefined && typeof link.newTab !== "boolean") {
      fail(subject, ["newTab must be true or false."]);
    }

    if (link.newTab ?? options.newTab) anyNewTab = true;
  });

  /* Checked once, and only when it can actually bite: a list that opens
     nothing in a new tab owes no announcement, so an empty override is
     harmless there and refusing it would be noise. */
  if (anyNewTab && options.strings.newTab.trim() === "") {
    fail("strings.newTab", [
      "at least one link opens in a new tab, and the announcement string is empty.",
      "A new tab that arrives unannounced is a change of context with no warning: the back button stops working and nothing said why (WCAG 3.2.5, technique G201).",
      'Translate the string — strings={{ newTab: " (s’ouvre dans un nouvel onglet)" }} — or turn newTab off and let the links open in place.',
    ]);
  }
}

/**
 * The host, without `www.`, for display beside a link label.
 *
 * Ported from the source system's links.ts with its one site coupling
 * removed: there is no base URL to resolve against, because a kit has no
 * site. That is the correct behaviour rather than a compromise — a relative
 * href has no destination host DIFFERENT from the page the reader is on, so
 * there is nothing to tell them.
 *
 * Returns null for anything that is not an http(s) URL, so a `mailto:` or a
 * `tel:` renders as its label alone rather than as a label followed by a
 * confusing hostname. Malformed input returns null too: a component's job
 * when it cannot parse a URL is to say nothing about it, not to guess.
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

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the link-list HTML because no
   component is available to them. Call assertLinkListMarkup(entry.body, file)
   from the page template or content loader; it throws with a corrective
   message on the first violation and is a no-op on a body with no link list,
   so it is safe to run over everything.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented link-list snippet — this very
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
  /** Character index of the `<`, for line numbers in messages. */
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
 * assignment-in-condition (DECISIONS entry 8).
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

const ROOT = "blocks-link-list";
const ITEM = "blocks-link-list__item";
const LINK = "blocks-link-list__link";
const LABEL = "blocks-link-list__label";
const HOST = "blocks-link-list__host";
const NEW_TAB = "blocks-link-list__new-tab";

/**
 * The text of an element, given the index of its opening tag.
 *
 * The tag patterns in this file cannot match a `>` inside an attribute value
 * (`[^>]*` forbids one anywhere in the tag), so the first `>` after the
 * opening `<` really is the end of that tag. From there the text runs to the
 * matching close, and any nested markup is dropped: what is wanted is the
 * string a reader hears, not the markup that painted it.
 *
 * Returns null when the element never closes — an unbalanced body is a
 * different mistake, and this guard does not parse HTML (see the header).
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

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Counted rather than parsed — see the header for what that buys and costs.
 * In `md`, seven checks:
 *
 * 1. The root is a `<ul>`, and it carries role="list". The role is not
 *    decoration: the stylesheet removes the markers, and Safari/VoiceOver
 *    drop list semantics from a list whose markers are gone unless the role
 *    restates them.
 * 2. Rows are `<li>` and links are `<a>`, each with an href. An `<a>` with
 *    no href has no link role and no tab stop.
 * 3. Every link carries a label span — the row's name.
 * 4. Every rendered host says where its row actually goes. Authored by hand
 *    here (the component derives it), and part of the accessible name, so a
 *    host that disagrees with the href misnames the destination for everyone.
 * 5. Every link that opens a new tab carries the visually hidden
 *    announcement (WCAG 3.2.5 / G201).
 * 6. Every link that opens a new tab carries rel="noopener".
 *
 * In `mdx`, hand-written link-list markup is refused outright, because the
 * checks above are the weaker half of the contract: only the component runs
 * the empty-label and refused-scheme rules, and an MDX file has the component
 * available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty is
 *               a no-op, so this can run over a whole collection.
 * @param file   What to call the file in the error, e.g.
 *               `src/content/projects/${id}.md` — the message must name the
 *               file to open (conventions §8).
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and points at <LinkList> instead.
 */
export function assertLinkListMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = classedTags(source);

  if (format === "mdx") {
    const raw = tags.find((hit) =>
      hit.classes.some((name) => name === ROOT || name.startsWith(`${ROOT}__`)),
    );

    if (raw) {
      throw new Error(
        [
          `A link list is written as raw markup in a component file (${file} line ${lineOf(source, raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that every row kept its name or that no row points at a javascript: href — those refusals only run inside the component.",
          "Use <LinkList links={[{ label: '…', url: '…' }]} /> instead.",
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/link-list.md.",
        ].join(" "),
      );
    }

    return;
  }

  const roots = tags.filter((hit) => hit.classes.includes(ROOT));
  if (roots.length === 0) return;

  for (const hit of roots) {
    if (hit.tag !== "ul") {
      throw new Error(
        [
          `class="${ROOT}" sits on a <${hit.tag}> rather than a <ul> (${file} line ${lineOf(source, hit.index)}).`,
          "The list element is what tells a reader how many destinations there are before they start through them.",
          "See docs/components/link-list.md for the full copy block.",
        ].join(" "),
      );
    }

    if (!/\srole\s*=\s*"list"/i.test(hit.attrs)) {
      throw new Error(
        [
          `A link list is missing role="list" (${file} line ${lineOf(source, hit.index)}).`,
          "The stylesheet removes the list markers, and Safari with VoiceOver drops list semantics from a list that has none — so the row count a reader relies on to know how many destinations there are disappears with the bullets.",
          `Write it as <ul class="${ROOT}" data-blocks-part="link-list" role="list">.`,
        ].join(" "),
      );
    }
  }

  const items = tags.filter((hit) => hit.classes.includes(ITEM));
  const wrongItem = items.find((hit) => hit.tag !== "li");
  if (wrongItem) {
    throw new Error(
      [
        `class="${ITEM}" sits on a <${wrongItem.tag}> rather than an <li> (${file} line ${lineOf(source, wrongItem.index)}).`,
        "Only <li> children count as rows of the list; anything else is content that happens to be inside it.",
        "See docs/components/link-list.md for the full copy block.",
      ].join(" "),
    );
  }

  const links = tags.filter((hit) => hit.classes.includes(LINK));

  for (const hit of links) {
    if (hit.tag !== "a" || !/\shref\s*=\s*"/i.test(hit.attrs)) {
      throw new Error(
        [
          `A link-list row is a <${hit.tag}>${hit.tag === "a" ? " with no href" : ""} rather than a link (${file} line ${lineOf(source, hit.index)}).`,
          "An <a> without an href has no link role, no tab stop, and no destination: the row looks clickable and is not.",
          "See docs/components/link-list.md for the full copy block.",
        ].join(" "),
      );
    }
  }

  const labels = tags.filter((hit) => hit.classes.includes(LABEL)).length;
  if (labels < links.length) {
    throw new Error(
      [
        `${file} has ${links.length} link-list row${links.length === 1 ? "" : "s"} and only ${labels} of them ${labels === 1 ? "carries" : "carry"} a name (class="${LABEL}").`,
        "The label is the link's accessible name; a row whose only text is a hostname tells a reader working through a link rotor nothing about which destination it is.",
        "Copy the whole row from docs/components/link-list.md rather than trimming an existing one.",
      ].join(" "),
    );
  }

  /* THE HOST IS AUTHORED HERE AND ONLY HERE, so this is the one rule the
     component path gets for free and the hand-written path has to be told.
     For each row, the host span between this link and the next one is read
     back and compared to what the href actually resolves to. A leading `www.`
     is stripped from the authored side: displayHost drops it, and an author
     who kept it is telling the truth either way. */
  for (const [position, hit] of links.entries()) {
    const nextLink = links[position + 1];
    const boundary = nextLink ? nextLink.index : source.length;

    const hostTag = tags.find(
      (tag) => tag.classes.includes(HOST) && tag.index > hit.index && tag.index < boundary,
    );
    if (!hostTag) continue;

    const shown = textOf(source, hostTag.index, "</span>");
    if (shown === null || shown === "") continue;

    const href = /\shref\s*=\s*"([^"]*)"/i.exec(hit.attrs)?.[1] ?? "";
    const actual = displayHost(href.trim());
    const line = lineOf(source, hostTag.index);

    if (actual === null) {
      throw new Error(
        [
          `A link-list row shows the host "${shown}" while its href is "${href}" (${file} line ${line}).`,
          "That href has no destination host to show: a relative link, a fragment, or a mailto: goes somewhere the reader is already at or somewhere with no hostname at all, so the component renders no host span for one.",
          `Drop the <span class="${HOST}"> from this row, or point the row at the absolute URL the host names.`,
        ].join(" "),
      );
    }

    if (shown.toLowerCase().replace(/^www\./, "") !== actual.toLowerCase()) {
      throw new Error(
        [
          `A link-list row shows the host "${shown}" while its href goes to "${actual}" (${file} line ${line}).`,
          "The host is the reader's only check on where a row actually goes, and since it joins the link's accessible name a wrong one is now asserted to every reader rather than only to sighted ones.",
          `Write the host exactly as the URL gives it, without "www.": <span class="${HOST}" data-blocks-part="link-list-host">${actual}</span> — or use <LinkList>, where the host is derived from the URL and cannot be typed at all.`,
        ].join(" "),
      );
    }
  }

  const newTabLinks = links.filter((hit) => /\starget\s*=\s*"_blank"/i.test(hit.attrs));
  if (newTabLinks.length === 0) return;

  const announcements = tags.filter((hit) => hit.classes.includes(NEW_TAB)).length;
  if (announcements < newTabLinks.length) {
    throw new Error(
      [
        `${file} has ${newTabLinks.length} link-list row${newTabLinks.length === 1 ? "" : "s"} opening in a new tab and only ${announcements} of them ${announcements === 1 ? "says" : "say"} so (class="${NEW_TAB}").`,
        "A new tab that arrives unannounced is a change of context with no warning: the back button stops working and nothing said why (WCAG 3.2.5, technique G201).",
        `Add <span class="${NEW_TAB} blocks-visually-hidden" data-blocks-part="link-list-new-tab"> (opens in a new tab)</span> inside each one, or drop target="_blank".`,
      ].join(" "),
    );
  }

  const unsafe = newTabLinks.find((hit) => !/\srel\s*=\s*"[^"]*\bnoopener\b/i.test(hit.attrs));
  if (unsafe) {
    throw new Error(
      [
        `A link-list row opens a new tab without rel="noopener" (${file} line ${lineOf(source, unsafe.index)}).`,
        "The opened page gets a handle on the window that opened it and can navigate it out from under the reader — a change of context nobody asked for, and the harder one to recover from because the original tab is no longer where it was.",
        'Write it as rel="noopener noreferrer".',
      ].join(" "),
    );
  }
}

/* --------------------------------------------------------------------------
   THE ROW'S LEADING MARK

   Mirrors meta-list's assertIconSlot rather than inventing a second shape:
   the same two failures matter here for the same two reasons, so the same
   two refusals are written. An empty slot is a row whose author asked for a
   glyph and shipped nothing; a focusable element inside the slot is a tab
   stop with no accessible name, because the wrapper is aria-hidden (the
   label is the row's name and the glyph repeats it in pixels).
   -------------------------------------------------------------------------- */

const ICON_FOCUSABLE: Array<{ test: RegExp; what: string }> = [
  { test: /<a\b[^>]*\bhref\b/i, what: "a link" },
  { test: /<(?:button|select|textarea)\b/i, what: "a form control" },
  { test: /<input\b/i, what: "an input" },
  { test: /\btabindex\s*=\s*["']?-?\d/i, what: "a tabindex" },
];

export function assertLinkIconSlot(label: string, name: string, html: string | undefined): void {
  const subject = `label: ${label}`;

  if (html === undefined || html.trim() === "") {
    fail(subject, [
      `this row asks for icon: "${name}", but nothing was passed in that slot.`,
      "The row would render a gap where its mark should be, which reads as a broken image rather than as a row with no icon.",
      `Pass the glyph as slotted markup — <svg slot="${name}" aria-hidden="true" …/> — or drop the icon field; the label already names the destination.`,
    ]);
  }

  const scannable = (html ?? "").replace(/<!--[\s\S]*?-->/g, "");

  for (const pattern of ICON_FOCUSABLE) {
    if (!pattern.test.test(scannable)) continue;

    fail(subject, [
      `the "${name}" icon slot contains ${pattern.what}.`,
      'The mark is decoration inside an aria-hidden wrapper, and a focusable element in an aria-hidden subtree is reachable by Tab while absent from the accessibility tree — a tab stop with no name (WCAG 4.1.2).',
      "The row is already a link; put nothing else focusable inside it.",
    ]);
  }
}
