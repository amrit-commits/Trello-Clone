import assert from "node:assert/strict";
import test from "node:test";
import { headings, summarySections } from "../lib/summary-format.mjs";

function report(actions, momentum = "Two cards are active.") {
  const bodies = ["Two of seven tasks are complete.", momentum, "One task is overdue.", actions];
  return headings.map((heading, i) => `## ${heading}\n\n${bodies[i]}`).join("\n\n");
}

test("summary accepts four populated sections and three Markdown actions", () => {
  const markdown = report("1. Review retrieval.\n2. Run evaluation.\n3. Record latency.");
  assert.equal(summarySections(markdown)?.length, 4);
  assert.equal(summarySections(markdown.replaceAll("\n", "\r\n"))?.length, 4);
});

test("summary rejects missing content and truncated or extra actions", () => {
  assert.equal(summarySections(report("1. Review.\n2. Evaluate.")), null);
  assert.equal(summarySections(report("1. Review.\n2. Evaluate.\n3. Check.\n4. Report.")), null);
  assert.equal(summarySections(report("1. Review.\n2. Evaluate.\n3. Check.", "")), null);
  assert.equal(summarySections("## Current Momentum\nWork is active."), null);
});
