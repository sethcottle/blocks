/*
  Every human-readable word the three prose components put into a document,
  in one file, with English defaults (conventions §6).

  WHY THE STRINGS ARE HERE AND NOT IN THE BEHAVIOUR. `@blocks-md/core`'s
  behaviors/prose.ts contains no strings at all, and that is a deliberate,
  verified property rather than an oversight: everything it touches is served
  document text, and it only toggles REFERENCES to elements the skin already
  put in the document. So the words live with the thing that renders them —
  here — and a translated page produces a translated widget with no runtime
  wiring at all.

  All three surfaces are plain flat objects of strings, so a consumer can
  hold them in JSON, in a content collection, or in whatever i18n system they
  already run, and pass the whole object (or one key of it) as a prop.

  Deliberately self-contained: no imports, so the copied skin owns every line
  of its own vocabulary.
*/

/* --------------------------------------------------------------------------
   THE SCROLL HINT — shared by prose-table and prose-pre
   -------------------------------------------------------------------------- */

/*
  TYPE ALIASES RATHER THAN INTERFACES, and the difference is not cosmetic:
  `mergeProseStrings` is constrained to `Record<string, string>`, and TypeScript
  gives an object type alias an implicit index signature while an interface
  gets none. Declared as interfaces, every call site in the three .astro skins
  failed to typecheck — invisibly here, because `tsc -p registry` checks the
  .ts files and the generic is only ever instantiated from a component. A
  consumer running `astro check` over the copied skin met all four errors.
*/
export type ProseScrollStrings = {
  /**
   * The operating hint for a scroll region, served as visually hidden
   * document text and referenced with `aria-describedby` while the region
   * actually overflows.
   *
   * It exists because `role="group"` tells a screen-reader user WHAT they
   * have arrived at and nothing about how to drive it: a tab stop that
   * announces its name but not that the arrow keys now scroll leaves the
   * reader to discover the one thing the stop was added for. Same gap, same
   * fix, as the carousel filmstrip's hint.
   */
  scrollHint: string;
};

export const defaultProseScrollStrings: ProseScrollStrings = {
  scrollHint: "Scrolls sideways. While it is focused, the arrow keys scroll it.",
};

/* --------------------------------------------------------------------------
   PROSE TABLE
   -------------------------------------------------------------------------- */

/** The table wrapper's whole vocabulary. Its NAME is not here: it is the
    table's own `<caption>`, which is document text the author wrote. */
export type ProseTableStrings = ProseScrollStrings;

export const defaultProseTableStrings: ProseTableStrings = { ...defaultProseScrollStrings };

/* --------------------------------------------------------------------------
   PROSE PRE
   -------------------------------------------------------------------------- */

export type ProsePreStrings = ProseScrollStrings & {
  /**
   * The code block's accessible name when its language is known.
   * `{language}` is substituted with the display name from the language map
   * (or with the raw language id when it is not in the map).
   *
   * A whole template rather than a suffix, so a translator controls word
   * order — "Rust code" and "code Rust" are both correct sentences in some
   * language, and a hard-coded "{language} + ' code'" concatenation is the
   * i18n bug that shape always becomes.
   */
  codeName: string;
  /** The name for a code block with no language: a plain fenced block, or a
      hand-written `<pre>`. */
  code: string;
};

export const defaultProsePreStrings: ProsePreStrings = {
  ...defaultProseScrollStrings,
  codeName: "{language} code",
  code: "Code",
};

/* --------------------------------------------------------------------------
   PROSE LINK
   -------------------------------------------------------------------------- */

export type ProseLinkStrings = {
  /**
   * The new-tab warning, rendered as visually hidden text INSIDE the anchor
   * so it joins the accessible name and is announced as one phrase
   * ("littlelink.io, opens in a new tab, link"). A `title` attribute or an
   * adjacent span would not be reliably announced at all.
   *
   * THE LEADING SPACE IS LOAD BEARING and must survive translation. The
   * accessible name is the concatenation of the anchor's text nodes; the
   * spec inserts separators, several engines historically did not, and
   * without the space a reader hears "littlelink.io(opens in a new tab)" as
   * one word. A space costs nothing where it is already handled.
   */
  newTab: string;
};

export const defaultProseLinkStrings: ProseLinkStrings = {
  newTab: " (opens in a new tab)",
};

/* --------------------------------------------------------------------------
   LANGUAGE DISPLAY NAMES

   The kit owns code-block naming end to end rather than deferring it to a
   site's Shiki transformer (the audit's finding about the source component:
   "explicitly mostly a deferral"), so the id-to-name map has to live
   somewhere a consumer can read and extend. It is data, not policy: pass
   `languages` to add or override entries per block, or edit this record once
   in your copy of the file.

   The values are display names, not the fence words, because the fence word
   is a machine token: a screen reader announcing "rs code" or "objectivec
   code" is reading an identifier out loud at someone.
   -------------------------------------------------------------------------- */

export const defaultLanguageNames: Record<string, string> = {
  astro: "Astro",
  bash: "Shell",
  c: "C",
  "c++": "C++",
  cpp: "C++",
  cs: "C#",
  csharp: "C#",
  css: "CSS",
  diff: "Diff",
  docker: "Dockerfile",
  dockerfile: "Dockerfile",
  elixir: "Elixir",
  erb: "ERB",
  go: "Go",
  graphql: "GraphQL",
  gql: "GraphQL",
  haskell: "Haskell",
  hbs: "Handlebars",
  html: "HTML",
  ini: "INI",
  java: "Java",
  javascript: "JavaScript",
  js: "JavaScript",
  json: "JSON",
  jsonc: "JSON with comments",
  jsx: "JSX",
  kotlin: "Kotlin",
  kt: "Kotlin",
  lua: "Lua",
  md: "Markdown",
  markdown: "Markdown",
  mdx: "MDX",
  nginx: "nginx configuration",
  objc: "Objective-C",
  php: "PHP",
  powershell: "PowerShell",
  ps1: "PowerShell",
  py: "Python",
  python: "Python",
  r: "R",
  rb: "Ruby",
  rs: "Rust",
  ruby: "Ruby",
  rust: "Rust",
  scala: "Scala",
  scss: "Sass",
  sh: "Shell",
  shell: "Shell",
  sql: "SQL",
  svelte: "Svelte",
  swift: "Swift",
  toml: "TOML",
  ts: "TypeScript",
  tsx: "TSX",
  typescript: "TypeScript",
  vue: "Vue",
  xml: "XML",
  yaml: "YAML",
  yml: "YAML",
  zig: "Zig",
  zsh: "Shell",
};

/** Language ids that mean "this is not a language". Shiki and remark both
    emit one of these for an unmarked fence, and "Plaintext code" is a worse
    name than "Code". */
const UNNAMED_LANGUAGES = new Set(["", "none", "plain", "plaintext", "text", "txt"]);

/**
 * Substitutes `{name}` placeholders. Unknown placeholders pass through
 * verbatim rather than becoming "undefined" in a name.
 */
export function formatProseString(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = values[key];
    return value === undefined ? whole : String(value);
  });
}

/**
 * The display name for a language id, or `undefined` when there is no
 * language to name.
 *
 * An id that is not in the map is returned VERBATIM rather than dropped: a
 * fence marked `mermaid` names itself better than the generic fallback does,
 * and the alternative — title-casing an arbitrary token — is a locale trap
 * (the Turkish dotless i turns `i` into `I` in one locale and `İ` in
 * another) for no gain. Add it to `languages` to give it a display name.
 */
export function displayLanguage(
  id: string | undefined,
  names: Record<string, string> = defaultLanguageNames,
): string | undefined {
  if (typeof id !== "string") return undefined;
  const key = id.trim().toLowerCase();
  if (UNNAMED_LANGUAGES.has(key)) return undefined;
  return names[key] ?? id.trim();
}

/**
 * A code block's accessible name: "Rust code", or "Code" when the block
 * carries no language.
 *
 * @param id    The raw language id (`data-language`, or the `lang` prop).
 * @param text  A COMPLETE strings object (merge partials first).
 * @param names The language display-name map.
 */
export function proseCodeName(
  id: string | undefined,
  text: ProsePreStrings,
  names: Record<string, string> = defaultLanguageNames,
): string {
  const language = displayLanguage(id, names);
  return language === undefined ? text.code : formatProseString(text.codeName, { language });
}

/* --------------------------------------------------------------------------
   MERGING
   -------------------------------------------------------------------------- */

/**
 * The one legal way to merge string layers, used by all three components.
 *
 * A plain spread lets an explicit `{ scrollHint: undefined }` — which
 * `Partial<T>` permits, and which conditional object building produces
 * naturally — clobber a default and render an empty hint or a name that says
 * "undefined". Only present string values on known keys override; later
 * layers win. Same rule as mergeNarrationStrings (DECISIONS.md entry 11).
 */
export function mergeProseStrings<T extends Record<string, string>>(
  defaults: T,
  ...layers: Array<Partial<T> | null | undefined>
): T {
  const merged: T = { ...defaults };
  const bag = merged as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaults) bag[key] = value;
    }
  }
  return merged;
}
