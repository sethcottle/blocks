/*
  Build-time guards for the disclosure (conventions §8), ported from the
  source system's structure-guards.ts.

  TWO AUTHORING PATHS, ONE RULE SET. The Astro path gets
  assertStructureText() on the summary prop. The hand-written path — the
  copy block in docs/components/disclosure.md, for markdown pipelines with
  no component layer — gets assertDisclosureMarkup(), which is the source's
  own content scan, brought back into the component that owns the rules
  rather than left as advice in an Anti-patterns list. An earlier draft of
  this file argued the scan "belongs to the consuming site's content
  pipeline, not to a copied component"; the kit has since settled the
  question the other way in a dozen components (callout, outcome, figure,
  subscribe and the rest all ship their own assert*Markup), and a rule
  enforced on one of two PUBLISHED authoring paths is not a rule.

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

/* --------------------------------------------------------------------------
   MARKDOWN SIDE — the hand-written path

   Call assertDisclosureMarkup(entry.body, file) from the content loader or
   page template. It throws with a corrective message on the first violation
   and is a no-op on a body with no disclosure, so it is safe to run over a
   whole collection.

   THE THREE FAILURE MODES, all of them things that happen to markup that
   gets copied and trimmed rather than things anybody types on purpose:

   1. The element stops being a <details>. A hand-rolled <div> + <button>
      loses find-in-page reveal of closed content — and that failure is
      invisible, because searching for a word inside a closed block looks
      exactly like the word not being on the page — and takes on manual
      aria-expanded bookkeeping the native element does for free.
   2. The <summary> goes missing or goes blank. The summary is the control's
      accessible name; without one the browser labels the control in the
      browser's language (Chrome announces "Details" on a page that is not
      about details), and a <details> with no summary is a disclosure whose
      control is a browser default.
   3. The body wrapper goes missing. It is not cosmetic: the summary owns
      its own padding so the pointer target and the focus ring span the full
      width of the box, which means the content's padding cannot live on the
      <details> and lives on the wrapper instead. Without it the text sits
      against the border.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a post that documents this very markup
 * does not fail on its own example. Content is replaced with blank lines
 * rather than deleted so reported line numbers still point at the real
 * line.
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

/** The class attribute of one opening tag, split into exact tokens.
    Membership is exact token equality — never a substring match, so a
    consumer's `blocks-disclosure-note` is somebody else's class. */
function classesOf(tag: string): string[] {
  const found = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(tag);
  return (found ? (found[1] ?? found[2] ?? found[3] ?? "") : "").split(/\s+/).filter(Boolean);
}

/**
 * The source of one element, from its opening tag to its matching close.
 *
 * Depth-counted, because a disclosure may hold another disclosure — the
 * component's own Usage says so — and the naive read would end the outer
 * one at the inner one's closing tag, then report a body wrapper missing
 * from markup that has one.
 */
function subtree(source: string, openerIndex: number, tag: string): string {
  const open = new RegExp(`<${tag}\\b`, "gi");
  const close = new RegExp(`</${tag}\\s*>`, "gi");
  open.lastIndex = openerIndex + 1;
  close.lastIndex = openerIndex + 1;

  let depth = 1;
  let nextOpen = open.exec(source);
  let nextClose = close.exec(source);

  while (nextClose) {
    if (nextOpen && nextOpen.index < nextClose.index) {
      depth += 1;
      nextOpen = open.exec(source);
      continue;
    }

    depth -= 1;
    if (depth === 0) return source.slice(openerIndex, nextClose.index + nextClose[0].length);
    nextClose = close.exec(source);
  }

  return source.slice(openerIndex);
}

/**
 * Reads a content body and refuses, on the hand-written path, the mistakes
 * the component refuses on the props path.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty
 *               is a no-op, so this can run over a whole collection.
 * @param file   A display path for the message — the file the author should
 *               open, e.g. `src/content/posts/${entry.id}.md` (conventions
 *               §8: a guard message names the file and prints the fix).
 * @param format `md` checks the hand-written markup; `mdx` refuses it and
 *               points at <Disclosure>, whose blank-summary refusal is the
 *               only thing that runs on literal JSX.
 */
export function assertDisclosureMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const where = (index: number) => `${file} line ${String(lineOf(source, index))}`;

  const roots = [...source.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>/g)].filter((hit) =>
    classesOf(hit[0]).includes("blocks-disclosure"),
  );

  if (format === "mdx") {
    const raw = roots[0];
    if (raw) {
      throw new Error(
        [
          `A disclosure is written as raw markup in a component file (${where(raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks that the summary says anything — the blank-summary refusal only runs inside the component.",
          'Use <Disclosure summary="The full nginx config">…</Disclosure> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/disclosure.md.",
        ].join(" "),
      );
    }
    return;
  }

  for (const hit of roots) {
    const name = (hit[1] ?? "").toLowerCase();
    const at = where(hit.index);

    const refuse: (...lines: string[]) => never = (...lines) => {
      throw new Error([`${at} (disclosure):`, ...lines].join(" "));
    };

    if (name !== "details") {
      refuse(
        `this disclosure is a <${name}>, not a <details>.`,
        "A hand-rolled disclosure loses find-in-page reveal of closed content, and that failure is invisible: searching for a word inside it looks exactly like the word not being on the page. It also takes on the aria-expanded bookkeeping the native element does for free, and a stale aria-expanded is worse than none.",
        'Write <details class="blocks-disclosure" data-blocks-part="disclosure-root">, and copy the whole block from docs/components/disclosure.md rather than trimming an existing one.',
      );
    }

    const inner = subtree(source, hit.index, name);
    const summary = /<summary\b[^>]*>([\s\S]*?)<\/summary\s*>/i.exec(inner);

    if (!summary) {
      refuse(
        "this disclosure has no <summary>.",
        'The summary is the control\'s accessible name. Without one the browser labels the control in its own language — Chrome announces "Details" on a page that is not about details — and every disclosure on the page announces identically.',
        'Add <summary class="blocks-disclosure__summary" data-blocks-part="disclosure-summary">The full nginx config</summary> as the first child.',
      );
    }

    if ((summary[1] ?? "").replace(/<[^>]*>/g, "").trim() === "") {
      refuse(
        "this disclosure's <summary> is empty.",
        "A blank summary renders a control with no accessible name, so the browser supplies one in its own language and the reader is told nothing about what is inside.",
        'Name the content rather than the action: "The full nginx config", never "Show more".',
      );
    }

    const bodyWrapper = [...inner.matchAll(/<[a-zA-Z][a-zA-Z0-9-]*\b[^>]*>/g)].some((tag) =>
      classesOf(tag[0]).includes("blocks-disclosure__body"),
    );

    if (!bodyWrapper) {
      refuse(
        "this disclosure has no body wrapper.",
        "The wrapper is not cosmetic: the summary owns its own padding so the pointer target and the focus ring span the full width of the box, which means the content's padding cannot live on the <details> and lives on the wrapper instead. Without it the text sits against the border.",
        'Wrap the content in <div class="blocks-disclosure__body" data-blocks-part="disclosure-body">, leaving blank lines around it so markdown inside keeps working.',
      );
    }
  }
}
