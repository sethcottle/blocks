/*
  The external-link predicate, on the four cases that are the reason it is a
  parsed URL comparison and not a string prefix test. Ported with the module
  from registry/src/astro/prose/links.ts, so the port is tested where it now
  lives — a drift between the two copies has to fail somewhere.
*/

import assert from "node:assert/strict";
import test from "node:test";

import { displayHost, isExternalHref, isWebHref } from "../src/index.ts";

const site = "https://example.com";

test("a spoofed host is external, however much of the site's URL it starts with", () => {
  assert.equal(isExternalHref("https://example.com.evil.test/login", site), true);
  assert.equal(isExternalHref("https://example.com/about", site), false);
});

test("scheme-relative markup carries a foreign origin inside something that looks like a path", () => {
  assert.equal(isExternalHref("//cdn.other.test/a", site), true);
  assert.equal(isExternalHref("/about", site), false);
  assert.equal(isExternalHref("#notes", site), false);
});

test("a malformed href is internal, because a false promise is worse than doing nothing", () => {
  assert.equal(isExternalHref("http://[", site), false);
});

test("external and 'is a web page' are two different questions", () => {
  assert.equal(isExternalHref("mailto:hi@example.com", site), true);
  assert.equal(isWebHref("mailto:hi@example.com", site), false);
  assert.equal(isWebHref("https://example.org/x", site), true);
});

test("host comparison is exact, and aliases are declared rather than guessed", () => {
  assert.equal(isExternalHref("https://www.example.com/x", site), true);
  assert.equal(
    isExternalHref("https://www.example.com/x", { url: site, hosts: ["www.example.com"] }),
    false,
  );
});

test("with no configured site every absolute URL is external and every relative one is not", () => {
  assert.equal(isExternalHref("https://example.com/x", undefined), true);
  assert.equal(isExternalHref("/x", undefined), false);
});

test("displayHost drops www, and says nothing about this site or a non-page", () => {
  assert.equal(displayHost("https://www.other.test/a", site), "other.test");
  assert.equal(displayHost("/about", site), null);
  assert.equal(displayHost("mailto:hi@example.com", site), null);
});
