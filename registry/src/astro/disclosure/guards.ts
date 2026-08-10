/*
  Build-time guard for the disclosure (conventions §8).

  Ported from the source system's structure-guards.ts, cut down to the one
  rule the Astro authoring path can enforce: the summary must say something.
  The source also scanned raw markdown bodies for hand-written disclosures
  that lost their <summary> or their body wrapper; that scan reads content-
  collection sources and belongs to the consuming site's content pipeline,
  not to a copied component — the canonical doc's Anti-patterns section
  carries those failure modes so a site porting the scan knows what to
  refuse.

  Accessibility invariants are build errors with corrective messages, not
  lint warnings (AGENTS.md non-negotiable 6): a blank summary renders a
  control with no accessible name, which is the exact defect this component
  exists to prevent and the one that looks completely fine in a diff. Astro
  names the page and component file in its prerender failure output, so the
  message's job is to name the prop, state the rule, and print the fix.
*/

/** Frames a build failure the way every guard in the kit does. */
function fail(component: string, subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. */
  throw new Error([`<${component}> (${subject}):`, ...lines].join(" "));
}

/**
 * A required piece of text that has to say something.
 *
 * Required props already refuse an omission, so this is aimed at the shape a
 * type cannot catch: a prop wired to a value that turned out to be an empty
 * string. For the summary, empty renders a control with no accessible name —
 * the browser supplies a label in its own language instead (Chrome writes
 * "Details" on a page that is not about details).
 */
export function assertStructureText(
  component: string,
  prop: string,
  value: unknown,
  why: string,
): void {
  if (typeof value !== "string" || value.trim() === "") {
    fail(component, `${prop}=""`, [
      `${prop} is required and cannot be blank.`,
      why,
      `Write what is inside rather than what the control does: summary="The full nginx config" rather than summary="Show more".`,
    ]);
  }
}
