import assert from "node:assert/strict";
import test from "node:test";
import { voltageStatus } from "../src/lib/voltage-status";

test("synced alone does not mean voltage reporting is configured", () => {
  assert.equal(voltageStatus({ synced: true, config: null }), "imbalanceMissing");
  assert.equal(voltageStatus({ synced: true, config: null, key_paired: false }), "imbalanceKey");
  assert.equal(voltageStatus(undefined), "imbalanceUnknown");
  const config = { hostname: "example.com", fields: { BrickVoltageMin: {}, BrickVoltageMax: {} } };
  assert.equal(voltageStatus({ synced: false, config }), "imbalanceSync");
  assert.equal(voltageStatus({ synced: true, config }), "imbalanceWaiting");
  assert.equal(voltageStatus({ synced: true, config: { ...config, fields: { BrickVoltageMin: {} } } }), "imbalanceMissing");
});
