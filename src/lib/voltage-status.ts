import { getSetting } from "./db";
import { apiBase } from "./tesla";

type ConfigResponse = {
  synced?: boolean;
  key_paired?: boolean;
  config?: { hostname?: string; fields?: Record<string, unknown> } | null;
};

export function voltageStatus(response?: ConfigResponse | null) {
  if (!response || !("config" in response)) return "imbalanceUnknown";
  if (!response.config?.hostname) {
    return response.key_paired === false ? "imbalanceKey" : "imbalanceMissing";
  }
  const fields = response.config.fields;
  if (!fields?.BrickVoltageMin || !fields.BrickVoltageMax) return "imbalanceMissing";
  if (response.synced === false) return "imbalanceSync";
  return response.synced === true ? "imbalanceWaiting" : "imbalanceUnknown";
}

type Status = ReturnType<typeof voltageStatus>;
let cached: { vin: string; until: number; status: Promise<Status> } | undefined;

async function checkConfig(vin: string, token: string): Promise<Status> {
  try {
    const res = await fetch(`${apiBase()}/api/1/vehicles/${encodeURIComponent(vin)}/fleet_telemetry_config`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    return res.ok ? voltageStatus((await res.json()).response) : "imbalanceUnknown";
  } catch {
    return "imbalanceUnknown";
  }
}

export function getVoltageStatus() {
  const vin = process.env.TESLA_VIN?.trim();
  if (!vin || !process.env.TESLA_TELEMETRY_REDIS_URL?.trim()) return "imbalanceSetup";
  // Leave token rotation to the vehicle poller.
  const token = getSetting("tesla_access_token");
  if (!token || !(Number(getSetting("tesla_expires_at")) > Date.now())) return "imbalanceUnknown";
  if (cached?.vin !== vin || cached.until <= Date.now()) {
    cached = { vin, until: Date.now() + 300_000, status: checkConfig(vin, token) };
  }
  return cached.status;
}
