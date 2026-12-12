import { createClient } from "@redis/client";
import { recordBrickVoltages } from "./battery-imbalance";

const globalForTelemetry = globalThis as unknown as { __teslaTelemetryStarted?: boolean };

export function startFleetTelemetry() {
  const url = process.env.TESLA_TELEMETRY_REDIS_URL?.trim();
  if (!url || globalForTelemetry.__teslaTelemetryStarted) return;

  const vin = process.env.TESLA_VIN?.trim();
  if (!vin) {
    console.error("[tesla-telemetry] TESLA_VIN is required");
    return;
  }

  const namespace = process.env.TESLA_TELEMETRY_NAMESPACE?.trim() || "tesla";
  globalForTelemetry.__teslaTelemetryStarted = true;
  void subscribe(url, `${namespace}_V_{${vin}}`, vin).catch(() => {
    globalForTelemetry.__teslaTelemetryStarted = false;
    console.error("[tesla-telemetry] Could not start Redis subscription");
  });
}

async function subscribe(url: string, channel: string, vin: string) {
  const client = createClient({ url });
  let reportedError = false;
  client.on("error", () => {
    if (!reportedError) console.error("[tesla-telemetry] Redis connection failed");
    reportedError = true;
  });
  client.on("ready", () => { reportedError = false; });

  try {
    await client.connect();
    await client.subscribe(channel, (message) => {
      try {
        recordBrickVoltages(message, vin);
      } catch {
        console.error("[tesla-telemetry] Could not store battery voltage reading");
      }
    });
  } catch (error) {
    if (client.isOpen) client.destroy();
    throw error;
  }
}
