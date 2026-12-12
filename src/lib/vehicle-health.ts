import { getDb } from "./db";

const DAY_MS = 86_400_000;
const MIN_PARKING_MS = DAY_MS / 4;
const MIN_CHARGE_GAIN = 20;

function getCapacityHistory() {
  // Both energy and SoC must come from the same readings. The session's
  // recorded energy can include energy added before its first SoC reading.
  const samples = getDb().prepare(`
    SELECT last.ts, 100.0 * (last.charge_energy_added - first.charge_energy_added) /
      (last.battery_level - first.battery_level) AS kwh
    FROM charges AS c
    JOIN snapshots AS first ON first.id = (
      SELECT id FROM snapshots
      WHERE ts = c.started_at AND source = 'api' AND charging_state IN ('Starting', 'Charging')
        AND battery_level BETWEEN 0 AND 100 AND charge_energy_added >= 0
      ORDER BY id LIMIT 1
    )
    JOIN snapshots AS last ON last.id = (
      SELECT id FROM snapshots
      WHERE ts > c.started_at AND ts <= c.ended_at AND source = 'api'
        AND ((ts < c.ended_at AND charging_state IN ('Starting', 'Charging'))
          OR (ts = c.ended_at AND charging_state = 'Complete'))
        AND battery_level BETWEEN 0 AND 100 AND charge_energy_added >= 0
      ORDER BY ts DESC, id DESC LIMIT 1
    )
    WHERE c.source = 'api'
      AND last.battery_level - first.battery_level >= ?
      AND last.charge_energy_added > first.charge_energy_added
      AND last.odometer_km = first.odometer_km
    ORDER BY last.ts
  `).all(MIN_CHARGE_GAIN) as { ts: number; kwh: number }[];

  const months = new Map<number, number[]>();
  for (const sample of samples) {
    const date = new Date(sample.ts);
    const month = new Date(date.getFullYear(), date.getMonth(), 1).getTime();
    const values = months.get(month) ?? [];
    values.push(sample.kwh);
    months.set(month, values);
  }

  return Array.from(months, ([month, values]) => {
    values.sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    const kwh = values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
    return { month, kwh };
  });
}

interface ParkingReading {
  ts: number;
  odometer_km: number;
  battery_level: number | null;
  charge_energy_added: number | null;
  charging_state: string | null;
  shift_state: string | null;
}

type ParkedReading = ParkingReading & { battery_level: number; charge_energy_added: number };

function isParked(reading: ParkingReading): reading is ParkedReading {
  return reading.charging_state === "Disconnected" &&
    (reading.shift_state == null || reading.shift_state === "P") &&
    reading.battery_level != null && reading.battery_level >= 0 && reading.battery_level <= 100 &&
    reading.charge_energy_added != null && reading.charge_energy_added >= 0;
}

function getParkingHistory(now: number) {
  const db = getDb();
  const readings = db.prepare(`
    SELECT ts, odometer_km, battery_level, charge_energy_added, charging_state, shift_state
    FROM snapshots WHERE source = 'api' AND ts BETWEEN ? AND ? ORDER BY ts, id
  `).all(now - 30 * DAY_MS, now) as unknown as ParkingReading[];
  const overlappingCharge = db.prepare(`
    SELECT 1 FROM charges
    WHERE source != 'demo' AND started_at < ? AND (ended_at IS NULL OR ended_at > ?)
    LIMIT 1
  `);

  const periods: { start: number; end: number; days: number; loss: number }[] = [];
  let first: ParkedReading | undefined;
  let last: ParkedReading | undefined;

  function finishPeriod() {
    if (!first || !last || last.ts - first.ts < MIN_PARKING_MS) return;
    if (overlappingCharge.get(last.ts, first.ts)) return;
    periods.push({
      start: first.ts,
      end: last.ts,
      days: (last.ts - first.ts) / DAY_MS,
      loss: first.battery_level - last.battery_level,
    });
  }

  for (const reading of readings) {
    if (!isParked(reading)) {
      finishPeriod();
      first = last = undefined;
      continue;
    }
    if (!first || reading.odometer_km !== first.odometer_km ||
        reading.charge_energy_added !== first.charge_energy_added) {
      finishPeriod();
      first = reading;
    }
    last = reading;
  }
  finishPeriod();

  const totalDays = periods.reduce((sum, period) => sum + period.days, 0);
  const totalLoss = periods.reduce((sum, period) => sum + period.loss, 0);
  return { periods, lossPerDay: totalDays ? totalLoss / totalDays : null };
}

export function getVehicleHealth(now = Date.now()) {
  const software = getDb().prepare(`
    SELECT id, observed_at, version FROM software_versions ORDER BY id DESC
  `).all() as { id: number; observed_at: number; version: string }[];

  return { capacity: getCapacityHistory(), parking: getParkingHistory(now), software };
}
