import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.DATABASE_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "tesla-odo-")), "t.db");

let stats: typeof import("../src/lib/stats");
let db: typeof import("../src/lib/db");
before(async () => {
  db = await import("../src/lib/db");
  stats = await import("../src/lib/stats");
});

test("a mistyped low reading does not turn the rebound into distance", () => {
  const insert = db.getDb().prepare("INSERT INTO snapshots (ts, odometer_km, source) VALUES (?, ?, ?)");
  insert.run(1_000, 20_000, "api");
  insert.run(2_000, 2_000, "manual"); // missing digit
  insert.run(3_000, 20_030, "api");
  insert.run(4_000, 20_050, "api");

  const deltas = stats.getOdometerDeltas(0, 10_000);
  const km = deltas.reduce((sum, d) => sum + Math.max(0, d.deltaKm), 0);
  assert.equal(km, 50);
});
