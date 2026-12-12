import { before, test } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_PATH = ":memory:";

let battery: typeof import("../src/lib/battery-imbalance");
before(async () => { battery = await import("../src/lib/battery-imbalance"); });

const vin = "5YJ3E1EA0LF000001";
const createdAt = "2026-12-10T12:00:00.123456789Z";
const min = { key: "BrickVoltageMin", value: { stringValue: "3.776" } };
const max = { key: "BrickVoltageMax", value: { doubleValue: 3.789 } };

function message(data: unknown[], overrides = {}) {
  return JSON.stringify({ vin, createdAt, data, ...overrides });
}

test("records a matched pair and ignores partial, invalid, foreign, or older records", () => {
  for (const payload of [
    message([min]),
    message([max]),
    message([min, { ...max, value: { invalid: true } }]),
    message([{ ...min, value: { floatValue: 3.8 } }, max]),
    message([min, max], { vin: "5YJ3E1EA0LF000002" }),
    message([min, max], { createdAt: "invalid" }),
    "not-json",
  ]) {
    battery.recordBrickVoltages(payload, vin);
  }
  assert.equal(battery.getBatteryImbalance(vin), null);

  battery.recordBrickVoltages(message([min, max]), vin);
  battery.recordBrickVoltages(message([min, { ...max, value: { floatValue: 3.799 } }], {
    createdAt: "2026-12-09T12:00:00Z",
  }), vin);
  const reading = battery.getBatteryImbalance(vin);
  assert.equal(reading?.measured_at, Date.parse(createdAt));
  assert.equal(reading?.min_volts, 3.776);
  assert.equal(reading?.max_volts, 3.789);
  assert.ok(Math.abs(reading.millivolts - 13) < 1e-9);

  battery.recordBrickVoltages(message([min, { ...max, value: min.value }], {
    createdAt: "2026-12-10T13:00:00Z",
  }), vin);
  assert.equal(battery.getBatteryImbalance(vin)?.millivolts, 0);
});
