/*
  @blocks-md/specimens — every human-readable string in one place.

  Conventions §6: no hardcoded UI strings in the code that emits markup. A
  specimen invents more prose than most components in the kit — a head
  sentence, a footnote, and a WCAG grade per row — and none of it is the
  author's own text, so all of it has to be reachable by a translator.
  DECISIONS entry 16 established where a zero-JavaScript component keeps its
  strings: beside the component, with an undefined-ignoring merge.

  TWO KINDS OF ENTRY. Plain strings, and functions that compose a sentence
  from parts. The functions exist so word order belongs to the translation and
  not to the emitter: a language that puts the plane before the tokens can
  write that sentence, which a concatenation of fragments would not allow.

  THE ARGUMENTS ARE HTML FRAGMENTS, already escaped and already marked up (a
  token name arrives as `<code>--blocks-ink</code>`, the theme word arrives
  wrapped in the span that swaps it). An override composes them; it must not
  build markup out of anything else, and it never receives author text —
  captions are escaped and inserted by the emitter, never routed through a
  string function.

  THE GRADE WORDS ARE HERE AND NOT IN colour.ts, which returns a key. "AA" is
  a WCAG level and reads the same in most languages; "below 3:1" and
  "decorative, exempt" do not, and a specimen whose only failure word is
  English is a specimen that fails quietly for everyone else.
*/

import type { GradeKey } from "./colour.ts";
import type { Theme } from "./token-source.ts";

export interface SpecimenStrings {
  /** The words for a theme, used in the head sentence of every specimen. */
  themeWord(theme: Theme): string;
  /** WCAG grades, keyed by what colour.ts derived. */
  grade: Record<GradeKey, string>;

  /** "Colour tokens, dark theme, on --blocks-bg-raised." */
  colourHead(parts: { theme: string; plane: string; count: number }): string;
  /** One row's facts: value, ratio, grade, and the gamut caveat when it applies. */
  colourFacts(parts: { value: string; ratio: string; grade: string; ambiguous: boolean }): string;
  /** The footnote under a colour ramp. */
  colourNote(parts: { file: string; plane: string; ambiguous: boolean }): string;

  /** "Type scale, 9 steps, each drawn at its own token in --blocks-font-text." */
  typeHead(parts: { face: string; count: number }): string;
  /** "--blocks-fs-prose, 1.0625rem, 17px, line height --blocks-lh-normal 1.5" */
  typeFacts(parts: {
    name: string;
    size: string;
    lineHeightName: string;
    lineHeight: string;
  }): string;
  /** A fixed size: the declared value and its pixel translation. */
  typeSizeFixed(parts: { value: string; px: string }): string;
  /** A fluid size: both ends of the clamp, never a single invented number. */
  typeSizeFluid(parts: { from: string; to: string; fromPx: string; toPx: string }): string;
  /** The footnote under a type scale. */
  typeNote(parts: { file: string; rootPx: number }): string;

  /** "Spacing scale, 14 steps, each bar drawn at its own token." */
  spaceHead(parts: { count: number }): string;
  /** "--blocks-space-4, 1rem, 16px" */
  spaceFacts(parts: { name: string; value: string }): string;
  /**
   * The footnote under a spacing scale.
   *
   * `grid` is the derived step — the largest whole number of pixels every
   * step is a multiple of — or undefined when the scale does not sit on one.
   * The source system asserted "every step is a whole number of the 4px grid"
   * as a hardcoded sentence; the audit called it "the one hand-written claim
   * in a system whose whole premise is that claims are derived". It is
   * derived now, and when it cannot be derived the sentence does not appear.
   */
  spaceNote(parts: { file: string; rootPx: number; grid: number | undefined }): string;
}

/** English, and the only strings the package ships. */
export const DEFAULT_STRINGS: SpecimenStrings = {
  themeWord: (theme) => (theme === "dark" ? "dark theme" : "light theme"),

  grade: {
    aaa: "AAA",
    aa: "AA",
    "aa-large": "AA large text only",
    "below-3": "below 3:1",
    "non-text-pass": "passes 1.4.11",
    "non-text-fail": "below 3:1",
    decorative: "decorative, exempt",
  },

  colourHead: ({ theme, plane }) => `Colour tokens, ${theme}, on ${plane}.`,

  colourFacts: ({ value, ratio, grade, ambiguous }) =>
    `${value}, ${ratio}, ${grade}${ambiguous ? ", worst of two gamut results" : ""}`,

  colourNote: ({ file, plane, ambiguous }) =>
    [
      `Ratios are WCAG 2.x relative luminance, computed at build time from ${file} against ${plane},`,
      "and the swatch is filled with the token itself rather than with the value printed beside it.",
      ambiguous
        ? "A value outside sRGB has two legal results, one per gamut behaviour, so the lower of the two is the one published."
        : "",
    ]
      .filter(Boolean)
      .join(" "),

  typeHead: ({ face, count }) =>
    `Type scale, ${count} ${count === 1 ? "step" : "steps"}, each drawn at its own token in ${face}.`,

  typeFacts: ({ name, size, lineHeightName, lineHeight }) =>
    `${name}, ${size}, line height ${lineHeightName} ${lineHeight}`,

  typeSizeFixed: ({ value, px }) => `${value}, ${px}`,

  typeSizeFluid: ({ from, to, fromPx, toPx }) =>
    `${from} to ${to}, ${fromPx} to ${toPx} with the viewport`,

  typeNote: ({ file, rootPx }) =>
    [
      `Sizes are read at build time from ${file}.`,
      `Pixel figures are that value at a ${rootPx}px root, which is a translation for the label and not what the browser is told:`,
      "a reader who has changed their font size gets larger text and the same tokens.",
      "A fluid step is given its two ends rather than a single number, because it has no single computed size.",
    ].join(" "),

  spaceHead: ({ count }) =>
    `Spacing scale, ${count} ${count === 1 ? "step" : "steps"}, each bar drawn at its own token.`,

  spaceFacts: ({ name, value }) => `${name}, ${value}`,

  spaceNote: ({ file, rootPx, grid }) => {
    const opening = [
      "Widths are set with the token itself, so a bar is the size it names.",
      `Pixel figures are read at build time from ${file} at a ${rootPx}px root`,
    ].join(" ");

    return grid === undefined
      ? `${opening}.`
      : `${opening}, and every step is a whole number of the ${grid}px grid — derived from the steps themselves rather than asserted.`;
  },
};

/**
 * Layers an override onto the defaults, ignoring explicit `undefined`.
 *
 * A plain spread is the bug this exists to prevent (DECISIONS entry 11): an
 * explicit `undefined` entry is legal under `Partial<SpecimenStrings>` and
 * would clobber a default, leaving a specimen with a blank grade word or an
 * empty head sentence. The nested `grade` record merges the same way.
 */
export function mergeStrings(override?: Partial<SpecimenStrings>): SpecimenStrings {
  if (!override) return DEFAULT_STRINGS;

  const merged = { ...DEFAULT_STRINGS };

  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    if (key === "grade") continue;
    (merged as Record<string, unknown>)[key] = value;
  }

  if (override.grade) {
    const grade = { ...DEFAULT_STRINGS.grade };
    for (const [key, value] of Object.entries(override.grade)) {
      if (value === undefined) continue;
      (grade as Record<string, string>)[key] = value;
    }
    merged.grade = grade;
  }

  return merged;
}
