export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { startPoller } = await import("./lib/poller");
    const { startBackups } = await import("./lib/ops");
    startPoller();
    startBackups();
    if (process.env.TESLA_TELEMETRY_REDIS_URL?.trim()) {
      const { startFleetTelemetry } = await import("./lib/fleet-telemetry");
      startFleetTelemetry();
    }
  }
}
