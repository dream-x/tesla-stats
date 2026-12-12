import { connection } from "next/server";
import { Suspense } from "react";
import { BarChart } from "@/components/BarChart";
import { getBatteryImbalance } from "@/lib/battery-imbalance";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { t } from "@/lib/i18n";
import { getVehicleHealth } from "@/lib/vehicle-health";

export default function HealthPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t.health.title}</h1>
      <Suspense fallback={<div className="text-neutral-500">{t.loading}</div>}>
        <VehicleHealth />
      </Suspense>
    </div>
  );
}

async function VehicleHealth() {
  await connection();
  const { capacity, parking, software } = getVehicleHealth();
  const imbalance = getBatteryImbalance();
  const telemetryConfigured = process.env.TESLA_TELEMETRY_REDIS_URL?.trim() && process.env.TESLA_VIN?.trim();
  const recentCapacity = capacity.at(-1);
  const monthLabel = new Intl.DateTimeFormat(t.intlLocale, { month: "short", year: "2-digit" });
  const capacityBars = capacity.map(({ month, kwh }) => ({
    key: String(month),
    label: monthLabel.format(month),
    value: kwh,
  }));

  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        <section className="card space-y-3">
          <h2 className="font-medium">{t.health.capacity}</h2>
          {recentCapacity ? (
            <p className="text-2xl font-semibold tabular-nums">
              ≈ {fmtNum(recentCapacity.kwh)} {t.units.kwh}
              <span className="ml-2 text-sm font-normal text-neutral-400">{monthLabel.format(recentCapacity.month)}</span>
            </p>
          ) : (
            <p className="text-sm text-neutral-400">{t.health.capacityEmpty}</p>
          )}
          <p className="text-xs text-neutral-400">{t.health.capacityNote}</p>
        </section>

        <section className="card space-y-3">
          <h2 className="font-medium">{t.health.imbalance}</h2>
          {imbalance ? (
            <>
              <p className="text-2xl font-semibold tabular-nums">
                {fmtNum(imbalance.millivolts)} {t.health.millivolts}
              </p>
              <p className="text-sm tabular-nums text-neutral-400">
                {fmtNum(imbalance.min_volts, 3)}–{fmtNum(imbalance.max_volts, 3)} {t.health.volts} ·{" "}
                <time dateTime={new Date(imbalance.measured_at).toISOString()}>
                  {fmtDateTime(imbalance.measured_at)}
                </time>
              </p>
              <p className="text-xs text-neutral-400">{t.health.imbalanceNote}</p>
            </>
          ) : (
            <p className="text-sm text-neutral-400">
              {telemetryConfigured ? t.health.imbalanceWaiting : t.health.imbalanceSetup}
            </p>
          )}
        </section>

        <section className="card space-y-3">
          <h2 className="font-medium">{t.health.parking}</h2>
          {parking.lossPerDay != null ? (
            <p className="text-2xl font-semibold tabular-nums">
              {fmtNum(parking.lossPerDay, 2)}{" "}
              <span className="text-sm font-normal text-neutral-400">{t.health.parkingRate}</span>
            </p>
          ) : (
            <p className="text-sm text-neutral-400">{t.health.parkingEmpty}</p>
          )}
          <p className="text-xs text-neutral-400">{t.health.parkingNote}</p>
          {parking.periods.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-neutral-300">{t.health.parkingRecent}</summary>
              <ul className="mt-2 divide-y divide-white/5">
                {parking.periods.slice(-8).reverse().map(({ start, end, days, loss }) => (
                  <li key={start} className="flex flex-wrap justify-between gap-x-3 py-1.5 tabular-nums">
                    <span className="text-neutral-400">{fmtDateTime(start)} – {fmtDateTime(end)}</span>
                    <span>{t.health.parkingHours(fmtNum(days * 24))} · {t.health.parkingLoss(fmtNum(loss))}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>

      {capacityBars.length > 0 && (
        <BarChart title={t.health.capacityHistory} unit={t.units.kwh} color="#34d399" data={capacityBars} />
      )}

      <section className="card space-y-3">
        <h2 className="font-medium">{t.health.software}</h2>
        {software.length === 0 ? (
          <p className="text-sm text-neutral-400">{t.health.softwareEmpty}</p>
        ) : (
          <>
            <p className="text-xs text-neutral-400">{t.health.softwareNote}</p>
            <ul className="divide-y divide-white/5 text-sm">
              {software.map(({ id, observed_at, version }, index) => (
                <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                  <span className="break-all font-mono">{version}</span>
                  <span className="space-x-2 tabular-nums text-neutral-400">
                    {index === 0 && <span className="text-xs text-emerald-400">{t.health.current}</span>}
                    <time dateTime={new Date(observed_at).toISOString()}>{fmtDateTime(observed_at)}</time>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
