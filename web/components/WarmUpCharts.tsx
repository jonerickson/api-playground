"use client";

import { useState, type PointerEvent } from "react";
import ApiName from "@/components/ApiName";
import Figures from "@/components/Figures";
import { number, share } from "@/lib/format";
import { colour, type Language } from "@/lib/languages";
import { percent } from "@/lib/scale";

type Props = { measured: Language[]; results: Record<string, number[]> };

/** One small chart for each API. They move together, so any second can be compared across all of them. */
export default function WarmUpCharts({ measured, results }: Props) {
  const [second, setSecond] = useState(1);
  const seconds = Math.max(...measured.map(({ id }) => results[id].length));
  const across = (n: number) => (seconds > 1 ? (n - 1) / (seconds - 1) : 0);

  function follow({ clientX, currentTarget }: PointerEvent) {
    const { left, width } = currentTarget.getBoundingClientRect();
    const place = Math.min(Math.max((clientX - left) / width, 0), 1);
    setSecond(Math.round(place * (seconds - 1)) + 1);
  }

  return (
    <>
      <label className="type-data mt-6 flex max-w-xl flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="w-24 tabular-nums">Second {second}</span>
        <input
          type="range"
          min={1}
          max={seconds}
          value={second}
          onChange={(event) => setSecond(Number(event.target.value))}
          className="h-6 min-w-0 flex-1 accent-ink"
        />
      </label>
      <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-x-8">
        {measured.map((api) => {
          const rates = results[api.id];
          const top = Math.max(...rates, 1);
          const now = rates[second - 1];
          const ready = rates.findIndex((rate) => rate >= top * 0.9) + 1;
          const line = rates.map((rate, index) => `${across(index + 1) * 100},${100 - (rate / top) * 100}`).join(" ");
          return (
            <li key={api.id}>
              <ApiName api={api} />
              <div
                aria-hidden
                onPointerMove={follow}
                onPointerDown={follow}
                className="relative mt-2.5 h-20 touch-pan-y border-y border-line"
                style={{ color: colour(api.id) }}
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                  <polygon points={`0,100 ${line} ${across(rates.length) * 100},100`} fill="currentColor" opacity="0.14" />
                  <polyline
                    points={line}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span className="absolute inset-y-0 w-px bg-muted" style={{ left: percent(across(second)) }} />
                {now !== undefined && (
                  <span
                    className="absolute size-2.5 -translate-1/2 rounded-full bg-current ring-2 ring-page"
                    style={{ left: percent(across(second)), top: percent(1 - now / top) }}
                  />
                )}
              </div>
              <p className="type-data mt-2 flex justify-between gap-2 text-sm tabular-nums">
                <span className="font-semibold">{now === undefined ? "–" : share(now / top)}</span>
                <span>{now === undefined ? "–" : `${number(now)}/s`}</span>
              </p>
              <p className="type-data mt-0.5 flex justify-between gap-x-2 text-xs text-muted tabular-nums max-sm:flex-col">
                <span>Top {number(top)}/s</span>
                <span>90% of it by {ready} s</span>
              </p>
            </li>
          );
        })}
      </ul>
      <Figures
        tables={[
          {
            title: "Requests answered in each second",
            headings: Array.from({ length: seconds }, (_, index) => `${index + 1} s`),
            rows: measured.map((api) => ({ api, cells: results[api.id].map((rate) => number(rate)) })),
          },
        ]}
      />
    </>
  );
}
