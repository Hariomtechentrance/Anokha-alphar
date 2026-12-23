"use client";

import { useState } from "react";
import { compactInr, inr } from "@/lib/format";

type Point = { day: string; revenue: number; orders: number };

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * pow;
}

const dayLabel = (key: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${key}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...opts });

/** Single-series column chart: revenue per day. Hover/focus a column for details. */
export function SalesChart({ data }: { data: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.revenue)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const peak = data.reduce((best, d, i) => (d.revenue > (data[best]?.revenue ?? 0) ? i : best), 0);
  const empty = data.every((d) => d.revenue === 0);

  return (
    <div>
      <div className="relative h-60 pl-12">
        {/* gridlines + y ticks */}
        {ticks.map((t) => (
          <div key={t} className="absolute right-0 left-12 border-t border-stone-200" style={{ bottom: `${(t / max) * 100}%` }}>
            <span className="absolute -top-2 -left-12 w-10 text-right text-[11px] text-ink-soft tabular-nums">{compactInr(t)}</span>
          </div>
        ))}
        {empty && (
          <div className="absolute inset-0 left-12 grid place-items-center text-sm text-ink-soft">No sales in the last 14 days yet</div>
        )}
        <div className="absolute inset-0 left-12 flex items-end gap-0.5">
          {data.map((d, i) => {
            const h = (d.revenue / max) * 100;
            const active = hover === i;
            return (
              <button
                key={d.day}
                type="button"
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${dayLabel(d.day, { day: "numeric", month: "short" })}: ${inr(d.revenue)} from ${d.orders} orders`}
              >
                {active && <span className="absolute inset-y-0 w-full rounded-md bg-brand-50" aria-hidden />}
                <span
                  className={`relative w-full max-w-6 rounded-t-[4px] transition-colors ${active ? "bg-brand-700" : "bg-brand-600"}`}
                  style={{ height: d.revenue > 0 ? `max(${h}%, 3px)` : "0px" }}
                />
                {i === peak && d.revenue > 0 && !active && (
                  <span className="absolute text-[11px] font-semibold whitespace-nowrap text-ink" style={{ bottom: `calc(${h}% + 4px)` }}>
                    {compactInr(d.revenue)}
                  </span>
                )}
                {active && (
                  <span
                    className={`pointer-events-none absolute z-10 w-36 rounded-xl bg-ink px-3 py-2 text-left text-xs text-cream shadow-lift ${
                      i > data.length - 4 ? "right-0" : i < 3 ? "left-0" : "left-1/2 -translate-x-1/2"
                    }`}
                    style={{ bottom: `calc(${Math.min(h, 70)}% + 10px)` }}
                  >
                    <span className="block text-cream/70">{dayLabel(d.day, { weekday: "short", day: "numeric", month: "short" })}</span>
                    <span className="mt-0.5 block text-sm font-bold">{inr(d.revenue)}</span>
                    <span className="block text-cream/70">
                      {d.orders} order{d.orders === 1 ? "" : "s"}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {/* x axis */}
      <div className="mt-2 flex gap-0.5 pl-12">
        {data.map((d, i) => (
          <div key={d.day} className={`flex-1 text-center text-[11px] text-ink-soft tabular-nums ${i % 2 ? "hidden sm:block" : ""}`}>
            {i === data.length - 1 ? "Today" : dayLabel(d.day, { day: "numeric", month: i === 0 ? "short" : undefined })}
          </div>
        ))}
      </div>
      {/* table view for screen readers */}
      <table className="sr-only">
        <caption>Revenue per day, last 14 days</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Revenue</th>
            <th>Orders</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <td>{d.day}</td>
              <td>{inr(d.revenue)}</td>
              <td>{d.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
