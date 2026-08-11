/*
  Test plumbing: parse a fragment, run plugins through a real unified
  processor, serialise the result.

  The plugins are driven with `unified().use(…).runSync(tree, file)` — the
  actual attach-and-transform path a consumer's pipeline uses, so the tests
  cover the plugin signature (a factory that takes options and returns a
  transformer) and not just the transform function. Parsing and serialising
  are done directly with the hast utilities rather than through
  rehype-parse/rehype-stringify, which keeps the dependency surface of the
  test suite to the two utilities the package already devDepends on.
*/

import assert from "node:assert/strict";
import type { Root } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { VFile } from "vfile";

export function parse(html: string): Root {
  return fromHtml(html, { fragment: true });
}

export function serialize(tree: Root): string {
  return toHtml(tree);
}

export function fileFor(path = "src/content/posts/post.md", cwd?: string): VFile {
  const file = new VFile({ path, value: "" });
  if (cwd !== undefined) file.cwd = cwd;
  return file;
}

/** The messages a run produced, as `ruleId: reason` strings. */
export function messagesOf(file: VFile): string[] {
  return file.messages.map((message) => `${message.ruleId ?? "?"}: ${message.reason}`);
}

/**
 * Asserts that a call refuses, that the refusal names the expected rule, and
 * that the message carries a file and a position — the three things that make
 * a build error actionable (conventions §8: name the file, print the fix).
 *
 * The position half is asserted rather than described. Several refusals are
 * raised on nodes a plugin CONSTRUCTED, which carry no `position` at all, and
 * a reporter given one of those prints no line and no column: the author is
 * told what is wrong and not where. Checking only `file` let that regress
 * invisibly, which is how this assertion came to be written.
 */
export function assertRefusal(run: () => unknown, ruleId: string, contains?: string): void {
  try {
    run();
  } catch (error) {
    const message = error as {
      ruleId?: string;
      reason?: string;
      file?: string;
      line?: number | null;
      column?: number | null;
    };
    assert.equal(message.ruleId, ruleId, `expected rule ${ruleId}, got ${String(message.ruleId)}`);
    assert.ok(
      typeof message.file === "string" && message.file !== "",
      "the refusal must name the file",
    );
    assert.ok(
      typeof message.line === "number" && message.line > 0,
      `the refusal must name a line; got ${String(message.line)}`,
    );
    assert.ok(
      typeof message.column === "number" && message.column > 0,
      `the refusal must name a column; got ${String(message.column)}`,
    );
    if (contains !== undefined) {
      assert.ok(
        (message.reason ?? "").includes(contains),
        `refusal should mention ${JSON.stringify(contains)}; got: ${String(message.reason)}`,
      );
    }
    return;
  }
  assert.fail(`expected a refusal with ruleId ${ruleId}, but nothing was thrown`);
}
