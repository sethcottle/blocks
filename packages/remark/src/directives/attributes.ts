/*
  Reading a directive's attributes, and refusing the ones that are not.

  THE RULE THIS FILE EXISTS FOR: an unknown attribute is an error, never a
  silent passthrough. `:::callout{variant=warning}` renders a perfectly
  ordinary-looking note callout if `variant` is ignored, and the author who
  typed it has no way to find out — the page is not broken, it is wrong, and
  it is wrong in the one channel (which kind of callout this is) the
  component exists to make legible without colour. Same for `sumary`,
  `lable`, `basis=` on a callout, or a `type` on a disclosure.

  So every directive declares exactly which attributes it takes, and
  anything else stops the build with three things in the message: the
  attribute that is not one, the ones that are, and — when the mistake is
  close enough to guess — the spelling that was meant. `variant` is worth
  guessing at because the roadmap's own shorthand spelt it that way; the kit
  calls it `type`, matching `<Callout type="warning">`, so that ONE name
  works in `.astro`, in `.mdx`, and in `.md`, and there is no second name for
  it to drift from.

  Values are strings and only strings. remark-directive hands over
  `Record<string, string | null | undefined>` with character references
  already decoded, and `{open}` — a bare attribute with no value — arrives
  as an empty string. That collision (`open` given with no value vs
  `label=""` given as nothing) is why the boolean reader and the text reader
  are separate functions rather than one clever one.
*/

import type { VFile } from "vfile";

import { blocksError } from "../message.ts";
import type { BlocksDirective } from "./nodes.ts";

/** The universal pair every directive in the kit accepts. */
export const COMMON_ATTRIBUTES = ["class", "id"] as const;

/** Attributes after the shortcuts have been folded in, values never null. */
export type Attributes = Record<string, string>;

/**
 * The attributes as written, with `.class` and `#id` shortcuts folded in
 * (remark-directive already does that folding) and nulls flattened to the
 * empty string so every reader below deals with one shape.
 */
export function attributesOf(node: BlocksDirective): Attributes {
  const out: Attributes = {};

  for (const [name, value] of Object.entries(node.attributes ?? {})) {
    out[name] = value ?? "";
  }

  return out;
}

/**
 * Edit distance, capped: used only to decide whether a misspelling is close
 * enough to name a replacement, so the exact number past 2 never matters.
 */
function distance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  let previous = Array.from({ length: cols }, (_, index) => index);

  for (let row = 1; row < rows; row += 1) {
    const current = [row];

    for (let col = 1; col < cols; col += 1) {
      const substitution = (previous[col - 1] ?? 0) + (a[row - 1] === b[col - 1] ? 0 : 1);
      const deletion = (previous[col] ?? 0) + 1;
      const insertion = (current[col - 1] ?? 0) + 1;
      current[col] = Math.min(substitution, deletion, insertion);
    }

    previous = current;
  }

  return previous[cols - 1] ?? Math.max(a.length, b.length);
}

/**
 * The name the author probably meant, or nothing.
 *
 * Case-insensitive first (`sourceurl` for `sourceUrl` is the single most
 * likely miss, because HTML attributes are case-insensitive and directive
 * attributes are not), then near-misses.
 */
export function closest(wrong: string, candidates: readonly string[]): string | undefined {
  const lower = wrong.toLowerCase();
  const insensitive = candidates.find((name) => name.toLowerCase() === lower);
  if (insensitive) return insensitive;

  let best: string | undefined;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const score = distance(lower, candidate.toLowerCase());
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  /* Two edits on a short word is already a different word: `type` is two
     edits from `id`, and suggesting it would be noise dressed as help. */
  return bestScore <= 2 && bestScore < Math.max(2, Math.ceil(wrong.length / 2)) ? best : undefined;
}

/**
 * Refuses every attribute the directive does not take.
 *
 * @param known    Attribute names this directive accepts, in doc order.
 * @param renamed  Names that ARE a real concept under a different spelling,
 *                 mapped to the spelling the kit uses. These get a message
 *                 that says what to write instead of a guess.
 */
export function assertKnownAttributes(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes,
  known: readonly string[],
  renamed: Readonly<Record<string, string>> = {},
): void {
  const accepted = [...known, ...COMMON_ATTRIBUTES];

  for (const name of Object.keys(attributes)) {
    if (accepted.includes(name)) continue;

    const rename = renamed[name];
    if (rename) {
      blocksError(file, node, [
        `\`${name}\` is not an attribute of \`${node.name}\` — the kit calls it \`${rename}\`.`,
        `The name matches the component prop, so one spelling works in .astro, .mdx and .md.`,
        `Write \`${rename}=${JSON.stringify(attributes[name] ?? "")}\`.`,
      ]);
    }

    const guess = closest(name, accepted);
    blocksError(file, node, [
      `\`${name}\` is not an attribute of \`${node.name}\`.`,
      guess ? `Did you mean \`${guess}\`?` : "",
      `It takes ${listOf(accepted)}.`,
      "An attribute nobody reads is not a no-op: the block renders as though you never typed it, which is the failure this refusal exists to make visible.",
    ]);
  }
}

/** "a, b, and c" — the accepted list, read as a sentence. */
export function listOf(names: readonly string[]): string {
  const quoted = names.map((name) => `\`${name}\``);
  if (quoted.length <= 1) return quoted[0] ?? "no attributes";
  if (quoted.length === 2) return `${quoted[0]} and ${quoted[1]}`;
  return `${quoted.slice(0, -1).join(", ")}, and ${quoted[quoted.length - 1]}`;
}

/**
 * A required piece of text that has to say something.
 *
 * The kit's own `assertText`/`assertStructureText` guards, moved one layer
 * out: in a component the failure is a prop wired to an empty string, here
 * it is `{label=}` or `{label=" "}`, and both render the same
 * name-less control the component refuses.
 */
export function requiredText(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes,
  name: string,
  why: string[],
): string {
  const raw = attributes[name];

  if (raw === undefined) {
    blocksError(file, node, [`\`${node.name}\` needs a \`${name}\`.`, ...why]);
  }

  if (raw.trim() === "") {
    blocksError(file, node, [
      `\`${name}\` on \`${node.name}\` is empty.`,
      ...why,
      "Blank is not a smaller version of it — the block renders with the part missing and nothing says so.",
    ]);
  }

  return raw;
}

/** The same rule for an attribute that may be absent but may not be blank. */
export function optionalText(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes,
  name: string,
  why: string[],
): string | undefined {
  if (attributes[name] === undefined) return undefined;
  return requiredText(file, node, attributes, name, why);
}

/**
 * A presence-gated boolean.
 *
 * `{open}` is on. `{open=true}` is on, because it reads as though it should
 * be. `{open=false}` is an ERROR rather than off — that is DECISIONS entry
 * 12 generalised: HTML boolean attributes are presence-gated, `hidden=false`
 * hides, and a surface that quietly reads `false` as off teaches an author a
 * rule the platform does not have. The fix is to delete the attribute, and
 * the message says so.
 */
export function booleanAttribute(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes,
  name: string,
): boolean {
  const raw = attributes[name];
  if (raw === undefined) return false;

  const value = raw.trim().toLowerCase();
  if (value === "" || value === "true" || value === name) return true;

  blocksError(file, node, [
    `\`${name}=${raw}\` on \`${node.name}\` is not how a boolean attribute works.`,
    'Presence is the switch, the same way `hidden="false"` still hides an element, so anything written here reads as on.',
    `Write \`{${name}}\` to turn it on, and leave it out entirely to turn it off.`,
  ]);
}

/**
 * A whole number in range.
 *
 * The kit's `assertHeadingLevel`, which exists because a heading that skips
 * a level is a hole in the document outline and the outline is the whole of
 * the no-script experience.
 */
export function integerAttribute(
  file: VFile,
  node: BlocksDirective,
  attributes: Attributes,
  name: string,
  min: number,
  max: number,
  fallback: number,
  why: string[],
): number {
  const raw = attributes[name];
  if (raw === undefined || raw.trim() === "") return fallback;

  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < min || value > max) {
    blocksError(file, node, [
      `\`${name}=${raw}\` on \`${node.name}\` is not a whole number from ${min} to ${max}.`,
      ...why,
    ]);
  }

  return value;
}

/**
 * A URL that is safe to put in an attribute.
 *
 * NOTHING DOWNSTREAM FILTERS THIS, and the wording of the refusal had to be
 * corrected to say so. It is tempting to write that the check merely
 * restates what the pipeline already does to markdown links — it does not.
 * Measured on a plain `remark-parse → remark-gfm → remark-rehype →
 * rehype-stringify` chain: `[x](javascript:alert(1))` serialises as
 * `<a href="javascript:alert(1)">`, and `[x](data:text/html,<b>)` as
 * `<a href="data:text/html,%3Cb%3E">`. mdast-util-to-hast runs
 * `normalizeUri`, which percent-encodes; it has no scheme allowlist at all.
 * (Scheme filtering is `rehype-sanitize`'s job, and a pipeline that renders
 * untrusted markdown owes itself one.)
 *
 * So this guard is not a restatement, it is the only thing standing between
 * a `sourceUrl=` and a scripting scheme in `href`/`cite`, and it is stricter
 * than the surrounding pipeline rather than equal to it. It refuses with a
 * message instead of rewriting silently, because quietly editing what
 * somebody typed is how a surface ends up with a rule nobody knows about —
 * and a message that told an author their ordinary markdown links were
 * already filtered would be the more dangerous half of the error.
 *
 * The accepted list is written once and the pattern is built from it, so the
 * schemes the check allows and the schemes the message names cannot drift.
 */
const SAFE_SCHEMES = [
  "http",
  "https",
  "mailto",
  "tel",
  "ftp",
  "xmpp",
  "irc",
  "news",
  "nntp",
  "sms",
] as const;

const SAFE_SCHEME = new RegExp(`^(?:${SAFE_SCHEMES.join("|")}):`, "i");
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

export function safeUrl(file: VFile, node: BlocksDirective, name: string, value: string): string {
  const url = value.trim();

  /* Relative, root-relative, protocol-relative and fragment URLs carry no
     scheme at all, which is the common case and the safe one. */
  if (!HAS_SCHEME.test(url)) return url;
  if (SAFE_SCHEME.test(url)) return url;

  blocksError(file, node, [
    `\`${name}\` on \`${node.name}\` uses the \`${url.split(":", 1)[0]}:\` scheme, which this plugin will not write into a link.`,
    "Nothing downstream removes it: `mdast-util-to-hast` only percent-encodes a destination, so a scripting scheme written into an attribute here reaches the page intact.",
    `Write a destination with no scheme — relative, root-relative, or a fragment — or one whose scheme is ${SAFE_SCHEMES.map((scheme) => `\`${scheme}:\``).join(", ")}.`,
  ]);
}
