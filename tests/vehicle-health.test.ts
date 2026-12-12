import { before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_PATH = ":memory:";

let db: typeof import("../src/lib/db");
let recordVehicleData: typeof import("../src/lib/recorder").recordVehicleData;
let getVehicleHealth: typeof import("../src/lib/vehicle-health").getVehicleHealth;

const HOUR = 3_600_000;
const start = new Date(2026, 0, 5, 12).getTime();

before(async () => {
  db = await import("../src/lib/db");
  ({ recordVehicleData } = await import("../src/lib/recorder"));
  ({ getVehicleHealth } = await import("../src/lib/vehicle-health"));
});

beforeEach(() => {
  db.getDb().exec("DELETE FROM snapshots; DELETE FROM charges; DELETE FROM software_versions");
});

function reading(ts: number, soc: number, energy: number, chargingState = "Disconnected", odometer = 1000) {
  recordVehicleData({
    charge_state: { battery_level: soc, charge_energy_added: energy, charging_state: chargingState },
    vehicle_state: { odometer },
  }, ts);
}

test("capacity matches energy and SoC baselines and takes the monthly median", () => {
  reading(start, 35, 2, "Charging");
  reading(start + HOUR, 55, 16, "Complete"); // 14 kWh / 20 points = 70 kWh
  reading(start + 2 * HOUR, 55, 0, "Charging");
  reading(start + 3 * HOUR, 75, 16, "Complete"); // 16 kWh / 20 points = 80 kWh
  reading(start + 4 * HOUR, 75, 0, "Charging");
  reading(start + 5 * HOUR, 78, 4, "Complete"); // Too small a gain
  reading(start + 6 * HOUR, 78, 0, "Charging");
  reading(start + 7 * HOUR, 100, 25, "Charging"); // Session still open
  assert.deepEqual(getVehicleHealth(start + 8 * HOUR).capacity, [
    { month: new Date(2026, 0, 1).getTime(), kwh: 75 },
  ]);
});

test("standby drain includes flat readings and excludes driving, charging, and short stops", () => {
  reading(start, 80, 0);
  reading(start + 12 * HOUR, 78, 0);
  reading(start + 13 * HOUR, 70, 0, "Disconnected", 1010); // car moved
  reading(start + 25 * HOUR, 70, 0, "Disconnected", 1010); // unchanged SoC, heartbeat reading
  reading(start + 26 * HOUR, 70, 0, "Charging", 1010);
  reading(start + 27 * HOUR, 80, 7, "Disconnected", 1010);
  reading(start + 29 * HOUR, 79, 7, "Disconnected", 1010);

  const { parking } = getVehicleHealth(start + 30 * HOUR);
  assert.deepEqual(parking.periods.map(({ loss, days }) => ({ loss, days })), [
    { loss: 2, days: 0.5 },
    { loss: 0, days: 0.5 },
  ]);
  assert.equal(parking.lossPerDay, 2);
  assert.equal(getVehicleHealth(start + 31 * 24 * HOUR).parking.lossPerDay, null);
});

test("a known charge breaks an otherwise unchanged parking interval", () => {
  reading(start, 80, 0);
  reading(start + 8 * HOUR, 78, 0);
  db.getDb().prepare("INSERT INTO charges (started_at, ended_at, source) VALUES (?, ?, 'manual')")
    .run(start + HOUR, start + 2 * HOUR);
  assert.deepEqual(getVehicleHealth(start + 9 * HOUR).parking, { periods: [], lossPerDay: null });
});

test("software history stores changes without requiring an odometer reading", () => {
  recordVehicleData({ vehicle_state: { car_version: "2026.40.1 abc" } }, start);
  recordVehicleData({ vehicle_state: { car_version: " 2026.40.1 abc " } }, start + HOUR);
  recordVehicleData({}, start + 2 * HOUR);
  recordVehicleData({ vehicle_state: { car_version: "2026.44.2 def" } }, start + 3 * HOUR);
  assert.deepEqual(
    getVehicleHealth(start + 4 * HOUR).software.map(({ version, observed_at }) => [version, observed_at]),
    [["2026.44.2 def", start + 3 * HOUR], ["2026.40.1 abc", start]],
  );
});
