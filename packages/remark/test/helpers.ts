/*
  Test rig.

  `render` runs the real pipeline a consumer would run — parse, GFM,
  directives, remark-rehype, stringify — so what the assertions compare is
  the HTML that reaches a browser, not an intermediate tree. That is the
  point: the contract this package has to keep is with the shipped
  behaviours and the shipped guards, both of which read bytes.

  `collapse` removes whitespace that sits BETWEEN tags and spans a newline,
  which is the only whitespace HTML makes insignificant here and the only
  kind the docs' copy blocks add for readability. Single spaces are left
  exactly where they are, on purpose: the space between `</svg>` and the
  callout's word, and the one between the outcome's value and its claim,
  are load-bearing text nodes, and a normaliser that ate them would let a
  test pass on markup that reads "41%fewer failed verifications" to a
  screen reader.
*/

import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { VFile } from "vfile";
import type { RemarkBlocksOptions } from "../src/directives/index.ts";
import { remarkBlocks } from "../src/directives/index.ts";
import type { RemarkBlocksLintOptions } from "../src/lint/index.ts";
import { remarkBlocksLint } from "../src/lint/index.ts";

export const FILE = "src/content/posts/example.md";

function file(markdown: string): VFile {
  return new VFile({ path: FILE, value: markdown });
}

/** The pipeline, compiled to HTML. */
export function render(markdown: string, options?: RemarkBlocksOptions): string {
  const out = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkBlocks, options ?? {})
    .use(remarkRehype)
    .use(rehypeStringify)
    .processSync(file(markdown));

  return String(out).trim();
}

/** The same, but returning the vfile so `data` can be inspected. */
export function process(markdown: string, options?: RemarkBlocksOptions): VFile {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkBlocks, options ?? {})
    .use(remarkRehype)
    .use(rehypeStringify)
    .processSync(file(markdown));
}

/** The message a refusal produced, or `undefined` when it compiled. */
export function refusal(markdown: string, options?: RemarkBlocksOptions): string | undefined {
  try {
    render(markdown, options);
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Runs the lint layer in warn mode and returns what it filed. */
export function lint(markdown: string, options: RemarkBlocksLintOptions = {}): string[] {
  const out = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkBlocksLint, { severity: "warn", ...options })
    .use(remarkRehype)
    .use(rehypeStringify)
    .processSync(file(markdown));

  return out.messages.map(
    (message) => `${message.ruleId}@${message.line}:${message.column} ${message.reason}`,
  );
}

/** Runs the lint layer in its default build-guard mode. */
export function guard(markdown: string, options: RemarkBlocksLintOptions = {}): string | undefined {
  try {
    unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkBlocksLint, options)
      .use(remarkRehype)
      .use(rehypeStringify)
      .processSync(file(markdown));
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Whitespace between tags that spans a newline is not content. */
export function collapse(html: string): string {
  return html.replace(/>\s*\n\s*</g, "><").trim();
}
