/*
  Language display names, and the two functions that turn a fence's language
  id into words.

  PORTED VERBATIM from registry/src/astro/prose/strings.ts, deliberately and
  with the duplication recorded rather than hidden: the map is data a consumer
  extends, the components ship it as copied source (that is what the registry
  model means), and this package cannot import from a copied skin. When the
  shared, non-behaviour util the prose skin's links.ts header anticipates
  lands in @blocks-md/core, BOTH copies collapse into it — this file and
  ./links.ts are the two that are waiting for it.

  The values are display names, not fence words, because a fence word is a
  machine token: a screen reader announcing "rs code" or "objectivec code" is
  reading an identifier out loud at someone.
*/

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

/** Ids that mean "this is not a language". "Plaintext code" is a worse name
    than "Code". */
const UNNAMED_LANGUAGES = new Set(["", "none", "plain", "plaintext", "text", "txt"]);

/**
 * Substitutes `{name}` placeholders. Unknown placeholders pass through
 * verbatim rather than becoming "undefined" in an accessible name.
 */
export function format(template: string, values: Record<string, string | number>): string {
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
 * and title-casing an arbitrary token is a locale trap (the Turkish dotless
 * i) for no gain.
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

/** A code block's accessible name: "Rust code", or the no-language fallback. */
export function codeName(
  id: string | undefined,
  strings: { codeName: string; code: string },
  names: Record<string, string> = defaultLanguageNames,
): string {
  const language = displayLanguage(id, names);
  return language === undefined ? strings.code : format(strings.codeName, { language });
}
