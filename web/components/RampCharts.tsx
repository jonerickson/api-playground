"use client";

import { useState, type PointerEvent } from "react";
import Figures from "@/components/Figures";
import FrameworkIcon from "@/components/FrameworkIcon";
import Segmented from "@/components/Segmented";
import type { Step } from "@/lib/benchmarks";
import { brief, ms, number, share } from "@/lib/format";
import { colour, label, type Language, type LanguageId } from "@/lib/languages";
import { logScale, percent } from "@/lib/scale";

type Props = { measured: Language[]; clients: number[]; results: Record<string, Step[]> };

/** Speed and slowness as clients join. One API is picked out, and the rest stay as a background to it. */
export default function RampCharts({ measured, clients, results }: Props) {
  const [chosen, setChosen] = useState<LanguageId>(measured[0].id);
  /** The line nearest the mouse, shown until it leaves. */
  const [near, setNear] = useState<LanguageId | null>(null);
  const active = measured.find(({ id }) => id === (near ?? chosen)) ?? measured[0];
  const plot = { measured, clients, results, active, onNear: setNear, onChoose: setChosen };

  return (
    <>
      <div className="mt-6">
        <Segmented
          label="API to pick out"
          value={active.id}
          options={measured.map((api) => ({
            value: api.id,
            label: label(api),
            icon: <FrameworkIcon framework={api.framework} className="size-3.5" />,
          }))}
          onChange={(id) => setChosen(id as LanguageId)}
        />
      </div>
      <p className="mt-4 min-h-24 max-w-2xl sm:min-h-12">{summary(active, clients, results[active.id])}</p>
      <div className="mt-6 grid gap-x-12 gap-y-12 xl:grid-cols-2">
        <Plot {...plot} title="Requests answered each second" about="Higher is better." read={({ rps }) => rps} />
        <Plot
          {...plot}
          title="How long the slowest 1% took"
          about="In milliseconds, or longer. Lower is better."
          read={({ p99 }) => p99}
        />
      </div>
      <Figures
        tables={[
          { title: "Requests answered each second", read: ({ rps }: Step) => number(rps) },
          { title: "Median time", read: ({ p50 }: Step) => ms(p50) },
          { title: "99th percentile", read: ({ p99 }: Step) => ms(p99) },
          { title: "Requests that failed", read: ({ errorRate }: Step) => share(errorRate) },
        ].map(({ title, read }) => ({
          title,
          headings: clients.map((count) => `${count} ${count === 1 ? "client" : "clients"}`),
          rows: measured.map((api) => ({ api, cells: results[api.id].map(read) })),
        }))}
      />
    </>
  );
}

function summary(api: Language, clients: number[], steps: Step[]) {
  const best = steps.reduce((best, step, index) => (step.rps > steps[best].rps ? index : best), 0);
  const last = steps.length - 1;
  const worst = steps.reduce((worst, step, index) => (step.errorRate > steps[worst].errorRate ? index : worst), 0);
  const { errorRate } = steps[worst];
  return (
    <>
      <strong className="font-semibold">{label(api)}</strong> was fastest with {clients[best]}{" "}
      {clients[best] === 1 ? "client" : "clients"}, at {number(steps[best].rps)} requests a second. With {clients[last]},
      half took {ms(steps[last].p50)} or less and 99% took {ms(steps[last].p99)} or less.{" "}
      {errorRate > 0 ? `With ${clients[worst]}, ${share(errorRate)} of requests failed.` : "None failed."}
    </>
  );
}

type PlotProps = Props & {
  title: string;
  about: string;
  read: (step: Step) => number;
  active: Language;
  onNear: (id: LanguageId | null) => void;
  onChoose: (id: LanguageId) => void;
};

/** The least space between the names at the ends of the lines, as a share of the height. */
const NAME_GAP = 0.05;

/** Moves names apart until none overlap, keeping their order. Positions run from 0 at the bottom to 1. */
function spread(ends: { id: LanguageId; at: number }[]) {
  const names = ends.toSorted((a, b) => a.at - b.at).map((end) => ({ ...end, name: end.at }));
  names.forEach((end, index) => {
    if (index > 0) end.name = Math.max(end.name, names[index - 1].name + NAME_GAP);
  });
  names.reverse().forEach((end, index) => {
    end.name = Math.min(end.name, index > 0 ? names[index - 1].name - NAME_GAP : 1);
  });
  return names;
}

function Plot({ title, about, read, measured, clients, results, active, onNear, onChoose }: PlotProps) {
  const { position, ticks } = logScale(measured.flatMap(({ id }) => results[id].map(read)));
  const across = (index: number) => (clients.length > 1 ? index / (clients.length - 1) : 0);
  const heights = (id: LanguageId) => results[id].map((step) => position(read(step)));
  const points = (id: LanguageId) =>
    heights(id)
      .map((height, index) => `${across(index) * 100},${100 - height * 100}`)
      .join(" ");
  const names = spread(measured.map(({ id }) => ({ id, at: heights(id).at(-1) ?? 0 })));

  function nearest({ clientX, clientY, currentTarget }: PointerEvent): LanguageId {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const place = Math.min(Math.max((clientX - left) / width, 0), 1) * (clients.length - 1);
    const [before, after] = [Math.floor(place), Math.ceil(place)];
    const distance = (id: LanguageId) => {
      const line = heights(id);
      const there = line[before] + (line[after] - line[before]) * (place - before);
      return Math.abs(1 - (clientY - top) / height - there);
    };
    return measured.reduce((best, { id }) => (distance(id) < distance(best) ? id : best), measured[0].id);
  }

  return (
    <figure className="min-w-0">
      <figcaption>
        <h3 className="type-display text-xl">{title}</h3>
        <p className="mt-1.5 text-sm text-muted">{about} Each line across is ten times the one below.</p>
      </figcaption>
      <div aria-hidden className="mt-7 ml-10 sm:mr-36">
        <div
          className="relative h-72 cursor-pointer"
          onPointerMove={(event) => event.pointerType === "mouse" && onNear(nearest(event))}
          onPointerLeave={() => onNear(null)}
          onClick={(event) => onChoose(nearest(event as unknown as PointerEvent))}
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              className="type-data absolute inset-x-0 h-px bg-line text-xs text-muted tabular-nums"
              style={{ bottom: percent(position(tick)) }}
            >
              <span className="absolute right-full -translate-y-1/2 pr-2 whitespace-nowrap">
                {tick < 1 ? tick : brief(tick).replace(".0", "")}
              </span>
            </span>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {measured
              .filter(({ id }) => id !== active.id)
              .map(({ id }) => (
                <polyline
                  key={id}
                  points={points(id)}
                  fill="none"
                  stroke="var(--muted)"
                  opacity="0.45"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            <polyline
              points={points(active.id)}
              fill="none"
              stroke={colour(active.id)}
              strokeWidth="3"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {results[active.id].map((step, index) => (
            <Point
              key={index}
              step={step}
              value={brief(read(step))}
              colour={colour(active.id)}
              left={percent(across(index))}
              bottom={percent(position(read(step)))}
              // A narrow screen has room for every other value.
              sparse={(clients.length - 1 - index) % 2 === 1}
              // The scale and the names of the lines are beside the ends, so the values there lean inwards.
              lean={index === 0 ? "-left-1.5" : index === clients.length - 1 ? "-right-1.5" : "-translate-x-1/2"}
            />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-y-0 left-full h-full w-4 overflow-visible max-sm:hidden">
            {names.map(({ id, at, name }) => (
              <path
                key={id}
                d={`M35 ${100 - at * 100} 90 ${100 - name * 100}`}
                stroke={id === active.id ? "var(--ink)" : "var(--line)"}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {names.map(({ id, name }) => (
            <span
              key={id}
              className={`type-data absolute left-full ml-5 translate-y-1/2 text-[0.6875rem] leading-none whitespace-nowrap max-sm:hidden ${id === active.id ? "font-semibold" : "text-muted"}`}
              style={{ bottom: percent(name) }}
            >
              {measured.filter((api) => api.id === id).map(label)}
            </span>
          ))}
        </div>
        <div className="type-data relative mt-3 h-4 text-xs text-muted tabular-nums">
          {clients.map((count, index) => (
            <span key={count} className="absolute -translate-x-1/2" style={{ left: percent(across(index)) }}>
              {count}
            </span>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">Clients at once</p>
      </div>
    </figure>
  );
}

type PointProps = { step: Step; value: string; colour: string; left: string; bottom: string; sparse: boolean; lean: string };

/** A dot with its value, or a cross where some requests failed. */
function Point({ step, value, colour, left, bottom, sparse, lean }: PointProps) {
  return (
    <span className="pointer-events-none absolute" style={{ left, bottom }}>
      <svg viewBox="0 0 12 12" className="absolute size-3 -translate-1/2 overflow-visible">
        {step.errorRate > 0 ? (
          <>
            <path d="M1 1 11 11M11 1 1 11" stroke="var(--page)" strokeWidth="6" />
            <path d="M1 1 11 11M11 1 1 11" stroke={colour} strokeWidth="2.5" />
          </>
        ) : (
          <circle cx="6" cy="6" r="4.5" fill={colour} stroke="var(--page)" strokeWidth="2" />
        )}
      </svg>
      <span
        className={`type-data absolute bottom-2 bg-page/80 px-0.5 text-xs leading-4 font-semibold tabular-nums ${lean} ${sparse ? "max-sm:hidden" : ""}`}
      >
        {value}
      </span>
    </span>
  );
}
