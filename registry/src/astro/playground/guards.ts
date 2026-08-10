/*
  The rules a playground has to satisfy, enforced as build failures
  (conventions §8): a rule that is a review comment is a rule that ships
  broken on the day nobody reviews. Self-contained — no imports — so the
  copied skin owns every line of its own enforcement; the three-pane union is
  restated here rather than imported from @blocks-md/core for that reason
  (structurally identical, checked by the skin that uses both).

  Three of the rules are the image-system rules wearing different names:

  - `title` is the preview's accessible name. An iframe with no title is
    announced as "frame", the same defect as an image announced as its
    filename: technically present, carrying nothing.
  - `height` reserves the frame's box before anything renders, exactly as
    width and height reserve an image's. It cannot be derived: the intrinsic
    height of a demo is not knowable without rendering it, and measuring it
    in the browser afterwards means the page has already jumped.
  - `scripts` set false against a source that contains a script is a
    contradiction in the same shape as `decorative` set against real alt
    text. Both claims are legible on their own and they cannot both be true,
    so it is a build error rather than a silent winner.

  And one is the kit's own: a blank PANE LABEL (a `strings.paneHtml`
  override wired to an empty value) renders an unnamed field and an unnamed
  tab — the exact defect for a screen reader user that a blank tab-set label
  is — so it fails the same way. The other name-bearing string overrides
  (figureLabel, previewTitle, codeFor) are held to the same rule: a blank
  previewTitle ships title="" and the frame announces as "frame", the very
  defect the title guard exists to prevent, so a blank override must not
  slip past it.
*/

type PaneName = "html" | "css" | "js";

type PlaygroundPanes = Record<PaneName, string>;

/** Source order of the panes: structure before presentation before behaviour. */
export const PANE_ORDER: readonly PaneName[] = ["html", "css", "js"];

function fail(title: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way, and this
     reads the same in a terminal and in the browser overlay. */
  throw new Error(
    [`<Playground> (${title || "untitled"}):`, ...lines, "See docs/components/playground.md."].join(
      " ",
    ),
  );
}

/**
 * Everything that has to be true before a playground can render.
 *
 * @param title           Names the preview to assistive technology.
 * @param height          Reserved height of the preview frame, in pixels.
 * @param source          The three panes, any of which may be empty.
 * @param editable        Panes the reader may change.
 * @param scripts         The author's explicit execution claim, if made.
 * @param sourceHasScript What the source actually contains (containsScript).
 * @param paneLabels      The resolved pane labels (strings surface applied).
 * @param text            The resolved name-bearing strings (surface applied).
 */
export function assertPlayground(
  title: unknown,
  height: unknown,
  source: PlaygroundPanes,
  editable: readonly string[],
  scripts: boolean | undefined,
  sourceHasScript: boolean,
  paneLabels: Record<PaneName, string>,
  text: { figureLabel: string; previewTitle: string; codeFor: string },
): void {
  const shown = typeof title === "string" ? title : "";

  if (typeof title !== "string" || title.trim() === "") {
    fail(shown, [
      "title is required and cannot be empty.",
      'It becomes the preview frame\'s accessible name, and a frame with no name is announced as "frame".',
      'Say what the preview shows, as in title="A LittleLink button".',
    ]);
  }

  if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
    fail(shown, [
      `height is ${String(height)}, which cannot reserve the preview's box, so the page will reflow under the reader when the frame renders.`,
      "Pass the height the demo needs, in pixels, as in height={220}.",
    ]);
  }

  const filled = PANE_ORDER.filter((pane) => source[pane].trim() !== "");

  if (filled.length === 0) {
    fail(shown, [
      "every pane is empty, so there is nothing to show and nothing to edit.",
      "Pass at least one of html, css, or js.",
    ]);
  }

  for (const pane of editable) {
    if (!PANE_ORDER.includes(pane as PaneName)) {
      fail(shown, [
        `editable names "${pane}", which is not a pane.`,
        `The panes are ${PANE_ORDER.join(", ")}.`,
      ]);
    }
    if (source[pane as PaneName].trim() === "") {
      fail(shown, [
        `editable names "${pane}", but that pane is empty.`,
        "A reader cannot edit a pane that is not there.",
        `Pass ${pane} with the code to show, or drop it from editable.`,
      ]);
    }
  }

  if (scripts === false && sourceHasScript) {
    fail(shown, [
      "scripts={false} was passed, and the source contains a script.",
      "Those contradict each other: the sandbox would refuse to run code the playground is built around, and the reader would see a demo that silently does nothing.",
      "Drop scripts={false} if the demo needs JavaScript, or remove the script if it does not.",
    ]);
  }

  for (const pane of filled) {
    if (paneLabels[pane].trim() === "") {
      const key = pane === "html" ? "paneHtml" : pane === "css" ? "paneCss" : "paneJs";
      fail(shown, [
        `the ${pane} pane's label is blank (a strings.${key} override wired to an empty value).`,
        "The label names the code block and its tab; blank, both announce as unnamed fields.",
        `Give strings.${key} real text, or remove the override to keep the default.`,
      ]);
    }
  }

  /* The other name-bearing strings, held to the pane-label rule: each names
     something a screen reader meets — the figure, the preview frame, the
     language tablist — and a blank override reintroduces the unnamed-thing
     defect silently, past the title guard above. */
  const names: Array<[keyof typeof text, string, string]> = [
    ["figureLabel", "the figure's accessible name", "the whole figure announces unnamed"],
    ["previewTitle", "the preview frame's title", 'the frame is announced as just "frame"'],
    ["codeFor", "the language picker's accessible name", "the tab set announces unnamed"],
  ];
  for (const [key, what, consequence] of names) {
    if (text[key].trim() === "") {
      fail(shown, [
        `strings.${key} is blank, and it is ${what} — blank, ${consequence}.`,
        `Give strings.${key} real text, or remove the override to keep the default.`,
      ]);
    }
  }
}

/**
 * A stable DOM id for one playground on one page.
 *
 * Deterministic rather than random, so a rebuild of unchanged content
 * produces a byte-identical page and a diff of built output stays readable.
 * FNV-1a over the title and the source: enough to separate two playgrounds
 * on one page, and not asked to do anything a hash this size cannot. The
 * corollary is documented in the component doc's anti-patterns: two
 * playgrounds with the SAME title and the SAME source on one page collide —
 * make the titles distinct, which the qualifier-based pane naming needs
 * anyway.
 */
export function playgroundId(title: string, source: PlaygroundPanes): string {
  const input = [title, source.html, source.css, source.js].join(" ");

  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return `blocks-pg-${(hash >>> 0).toString(36)}`;
}

/**
 * Trims a pane the way an author expects.
 *
 * Template literals in `.mdx`/`.astro` are written indented inside the tag,
 * so the raw value opens with a newline and closes with the indentation of
 * the closing brace. Both would render as leading and trailing blank space
 * in a code pane and, for the HTML pane, as stray text nodes in the frame.
 * Common indentation is stripped as well, so the code reads at column zero
 * rather than four levels into the page that happens to contain it.
 */
export function dedent(value: string | undefined): string {
  if (!value) return "";

  const lines = value.replace(/\t/g, "  ").split("\n");

  while (lines.length > 0 && (lines[0] ?? "").trim() === "") lines.shift();
  while (lines.length > 0 && (lines[lines.length - 1] ?? "").trim() === "") lines.pop();

  const indents = lines
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const match = /^ */.exec(line);
      return match === null ? 0 : match[0].length;
    });

  const common = indents.length > 0 ? Math.min(...indents) : 0;

  return lines.map((line) => line.slice(common)).join("\n");
}
