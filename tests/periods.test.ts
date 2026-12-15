import { test } from "node:test";
import assert from "node:assert/strict";
import { resolvePeriod } from "../src/lib/periods";

const now = new Date(2026, 11, 15, 12);

test("custom period accepts a valid range", () => {
  const p = resolvePeriod({ period: "custom", from: "2026-01-01", to: "2026-01-31" }, now);
  assert.equal(p.key, "custom");
  assert.equal(p.from, new Date(2026, 0, 1).getTime());
  assert.equal(p.to, new Date(2026, 1, 1).getTime());
});

test("custom period rejects overflowing dates and unbounded ranges", () => {
  for (const [from, to] of [
    ["2026-02-31", "2026-03-05"],
    ["0001-01-01", "2026-01-01"],
    ["2000-01-01", "9999-12-31"],
    ["2026-03-01", "2026-02-01"],
  ]) {
    assert.equal(resolvePeriod({ period: "custom", from, to }, now).key, "month", `${from} — ${to}`);
  }
});
