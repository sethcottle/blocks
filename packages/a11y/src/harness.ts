/*
  THE CHECK FORMAT, AND WHY IT IS NOT A TREE SNAPSHOT.

  The obvious harness dumps the whole accessibility tree per page and diffs it
  against a committed file. That catches everything and is worthless: any
  copy edit on a demo page rewrites the snapshot, so the snapshot gets
  regenerated without being read, and a real regression lands inside a hundred
  lines of noise nobody reviewed.

  So a check names ONE element and asserts ONLY the properties that carry a
  claim — the role a doc says it exposes, the accessible name a reader hears,
  the state that must track an interaction. Everything else about that element
  is free to change. A failure prints the claim in words, because the point of
  the failure is to be actionable by someone who has not read this file.
*/

import type { Browser, Page } from "puppeteer-core";
import { openPage, type AxNode, type PageSession } from "./session.ts";

export interface Expectation {
  /** WAI-ARIA role as the engine computed it. */
  role?: string;
  /** The accessible name (accname). A RegExp when only part of it is the claim. */
  name?: string | RegExp;
  /** The accessible description — usually aria-describedby. */
  description?: string | RegExp;
  /**
   * Computed AX properties: `expanded`, `pressed`, `disabled`, `level`…
   *
   * `null` asserts the property is ABSENT, which is not the same as false and
   * is the only correct assertion for several of them. Chrome reports
   * `disabled="true"` on a disabled control and reports NO disabled property
   * at all on an enabled one — so a re-enabled button checked against
   * `disabled: false` fails while being perfectly correct.
   */
  props?: Record<string, string | number | boolean | null>;
  /**
   * `true` asserts the element is in the DOM but deliberately kept OUT of the
   * accessibility tree (aria-hidden, or a presentational wrapper). Distinct
   * from a selector that matches nothing, which is always a failure.
   */
  ignored?: boolean;
}

export interface Check {
  /** Playground path, e.g. "/tabs/". */
  page: string;
  /** The claim, in words. Printed verbatim when it fails. */
  claim: string;
  /** CSS selector for the element under test. */
  select: string;
  /** Which match, when the demo page has several. */
  nth?: number;
  /** Drive the component into the state the claim is about. */
  before?: (page: Page) => Promise<void>;
  expect: Expectation;
}

export interface Result {
  check: Check;
  ok: boolean;
  /** Why it failed, one line per wrong property. Empty when ok. */
  problems: string[];
  actual: AxNode | null;
}

function compare(expect: Expectation, actual: AxNode): string[] {
  const problems: string[] = [];
  const match = (want: string | RegExp, got: string) =>
    typeof want === "string" ? want === got : want.test(got);

  if (expect.ignored === true && !actual.ignored) {
    problems.push(`should be kept out of the accessibility tree, but the engine exposes it as ${actual.role || "(no role)"}`);
  }
  if (expect.ignored !== true && actual.ignored) {
    problems.push("the engine left this element OUT of the accessibility tree — a screen reader cannot reach it");
    return problems; // every other assertion is meaningless on an ignored node
  }
  if (expect.role !== undefined && expect.role !== actual.role) {
    problems.push(`role: expected ${JSON.stringify(expect.role)}, computed ${JSON.stringify(actual.role)}`);
  }
  if (expect.name !== undefined && !match(expect.name, actual.name)) {
    problems.push(`accessible name: expected ${expect.name}, computed ${JSON.stringify(actual.name)}`);
  }
  if (expect.description !== undefined && !match(expect.description, actual.description)) {
    problems.push(`accessible description: expected ${expect.description}, computed ${JSON.stringify(actual.description)}`);
  }
  for (const [key, want] of Object.entries(expect.props ?? {})) {
    const got = actual.props[key];
    if (want === null) {
      if (got !== undefined) {
        problems.push(`property ${key}: expected the engine to compute none, got ${JSON.stringify(got)}`);
      }
    } else if (got === undefined) {
      problems.push(`property ${key}: expected ${want}, but the engine computed no ${key} at all`);
    } else if (String(want) !== got) {
      problems.push(`property ${key}: expected ${JSON.stringify(String(want))}, computed ${JSON.stringify(got)}`);
    }
  }
  return problems;
}

/**
 * Run every check, grouping by page so each demo page is loaded once. Checks
 * with a `before` step get their own fresh load — a component driven into a
 * state must not leak that state into the next claim about its rest state.
 */
export async function runChecks(browser: Browser, baseUrl: string, checks: Check[]): Promise<Result[]> {
  const results: Result[] = [];
  const byPage = new Map<string, Check[]>();
  for (const c of checks) byPage.set(c.page, [...(byPage.get(c.page) ?? []), c]);

  for (const [path, pageChecks] of byPage) {
    const stateless = pageChecks.filter((c) => !c.before);
    const stateful = pageChecks.filter((c) => c.before);

    if (stateless.length > 0) {
      const session = await openPage(browser, baseUrl + path);
      for (const check of stateless) results.push(await run(session, check));
      await session.page.close();
    }
    for (const check of stateful) {
      const session = await openPage(browser, baseUrl + path);
      results.push(await run(session, check));
      await session.page.close();
    }
  }
  return results;
}

async function run(session: PageSession, check: Check): Promise<Result> {
  try {
    if (check.before) await check.before(session.page);
    const actual = await session.ax(check.select, check.nth ?? 0);
    if (!actual) {
      return { check, ok: false, actual: null, problems: [`nothing in the DOM matches ${JSON.stringify(check.select)}`] };
    }
    const problems = compare(check.expect, actual);
    return { check, ok: problems.length === 0, problems, actual };
  } catch (error) {
    return { check, ok: false, actual: null, problems: [`check threw: ${(error as Error).message}`] };
  }
}
