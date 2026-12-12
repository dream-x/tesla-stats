import { getDb } from "./db";

type VoltageReading = {
  measured_at: number;
  min_volts: number;
  max_volts: number;
};

function readVoltage(value: unknown): number | undefined {
  if (!value || typeof value !== "object") return;
  const { invalid, doubleValue, floatValue, stringValue } = value as Record<string, unknown>;
  if (invalid === true) return;
  const raw = doubleValue ?? floatValue ?? stringValue;
  const volts = typeof raw === "string" && raw.trim() ? Number(raw) : raw;
  if (typeof volts === "number" && Number.isFinite(volts) && volts > 0) return volts;
}

export function recordBrickVoltages(message: string, vin: string) {
  let decoded: unknown;
  try {
    decoded = JSON.parse(message);
  } catch {
    return;
  }
  if (!decoded || typeof decoded !== "object") return;
  const { vin: sourceVin, createdAt, data } = decoded as Record<string, unknown>;
  if (sourceVin !== vin || typeof createdAt !== "string" || !Array.isArray(data)) return;
  const measuredAt = Date.parse(createdAt);
  if (!Number.isFinite(measuredAt)) return;

  const min = readVoltage(data.find((sample) => sample?.key === "BrickVoltageMin")?.value);
  const max = readVoltage(data.find((sample) => sample?.key === "BrickVoltageMax")?.value);
  if (min == null || max == null || max < min) return;

  getDb().prepare(`
    INSERT INTO battery_imbalance (vin, measured_at, min_volts, max_volts)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(vin) DO UPDATE SET
      measured_at = excluded.measured_at,
      min_volts = excluded.min_volts,
      max_volts = excluded.max_volts
    WHERE excluded.measured_at > battery_imbalance.measured_at
  `).run(vin, measuredAt, min, max);
}

export function getBatteryImbalance(vin = process.env.TESLA_VIN?.trim()) {
  if (!vin) return null;
  const reading = getDb().prepare(`
    SELECT measured_at, min_volts, max_volts FROM battery_imbalance WHERE vin = ?
  `).get(vin) as VoltageReading | undefined;
  return reading ? { ...reading, millivolts: (reading.max_volts - reading.min_volts) * 1000 } : null;
}
