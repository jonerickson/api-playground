"use client";

import FrameworkIcon from "@/components/FrameworkIcon";
import { Tooltip } from "radix-ui";
import { useMemo, useState, type ReactNode } from "react";
import Segmented from "@/components/Segmented";
import Stream from "@/components/Stream";
import type { Benchmarks, Measurement } from "@/lib/benchmarks";
import { colour, type Language } from "@/lib/languages";
import { logScale, percent } from "@/lib/scale";

const number = (value: number, digits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const ms = (value: number) => `${number(value, value < 1 ? 2 : value < 10 ? 1 : 0)} ms`;

type Results = Record<string, Measurement>;
type ChartProps = { measured: Language[]; results: Results };

export default function BenchmarkCharts({ benchmarks, measured }: { benchmarks: Benchmarks; measured: Language[] }) {
  const [scenario, setScenario] = useState(benchmarks.scenarios[0]);
  const results: Results = benchmarks.results[scenario.id];
  const rates = useMemo(
    () => Object.fromEntries(measured.map(({ id }) => [id, results[id].rps])),
    [measured, results],
  );

  return (
    <Tooltip.Provider delayDuration={80}>
      <div className="mt-10">
        <Segmented
          label="What the clients asked for"
          value={scenario.id}
          options={benchmarks.scenarios.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(id) => setScenario(benchmarks.scenarios.find((option) => option.id === id) ?? scenario)}
        />
        <p className="mt-3 text-sm text-muted">{scenario.description}</p>
      </div>

      <div className="mt-10">
        <Stream measured={measured} rates={rates} format={number} />
      </div>

      <div className="mt-14 grid gap-x-16 gap-y-14 lg:grid-cols-[3fr_2fr]">
        <Latency measured={measured} results={results} />
        <Memory measured={measured} results={results} />
      </div>

      <Table title={`All measurements: ${scenario.name.toLowerCase()}`} measured={measured} results={results} />
    </Tooltip.Provider>
  );
}

/** A row of a chart. Pointing at it, or moving focus to it, shows its exact values. */
function Row({ name, framework, details, children }: { name: string; framework: Language["framework"]; details: string; children: ReactNode }) {
  return (
    <li>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <div tabIndex={0} className="grid grid-cols-[7.75rem_1fr] items-center gap-3 rounded-sm py-1.5">
            <span className="type-data flex items-center gap-2 text-sm leading-tight">
              <FrameworkIcon framework={framework} />
              <span>
                {name} <span className="block text-xs text-muted">{framework}</span>
              </span>
            </span>
            {children}
          </div>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            sideOffset={2}
            className="type-data z-30 max-w-[calc(100vw-2rem)] rounded-md bg-ink px-3 py-2 text-xs text-page"
          >
            {details}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </li>
  );
}

function Latency({ measured, results }: ChartProps) {
  const { position, ticks } = logScale(measured.flatMap(({ id }) => [results[id].p50, results[id].p99]));
  const at = (value: number) => percent(position(value));
  const move = "transition-[left,right] duration-500 motion-reduce:transition-none";

  return (
    <figure>
      <figcaption>
        <h2 className="type-display text-xl">How long a request took</h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          In milliseconds. Further left is faster.
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-muted" /> Median
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3.5 w-[3px] bg-muted" /> 95% were quicker
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-[2px] bg-muted" /> 99% were quicker
          </span>
        </p>
      </figcaption>
      <div className="relative mt-5">
        <div aria-hidden className="absolute inset-y-0 right-2 left-[7.25rem]">
          {ticks.map((tick) => (
            <span key={tick} className="absolute inset-y-0 w-px bg-line" style={{ left: at(tick) }} />
          ))}
        </div>
        <ul className="relative">
          {measured.map(({ id, name, framework }) => {
            const { p50, p95, p99 } = results[id];
            return (
              <Row
                key={id}
                name={name}
                framework={framework}
                details={`Median ${ms(p50)}, 95th percentile ${ms(p95)}, 99th percentile ${ms(p99)}`}
              >
                <span className="relative mr-2 block h-6" style={{ color: colour(id) }}>
                  <span
                    className={`absolute top-1/2 h-0.5 -translate-y-1/2 bg-current ${move}`}
                    style={{ left: at(p50), right: percent(1 - position(p99)) }}
                  />
                  <span
                    className={`absolute top-1/2 h-2.5 w-0.5 -translate-1/2 bg-current ${move}`}
                    style={{ left: at(p99) }}
                  />
                  <span
                    className={`absolute top-1/2 h-5 w-[3px] -translate-1/2 bg-current ${move}`}
                    style={{ left: at(p95) }}
                  />
                  <span
                    className={`absolute top-1/2 size-3 -translate-1/2 rounded-full bg-current ring-2 ring-page ${move}`}
                    style={{ left: at(p50) }}
                  />
                </span>
              </Row>
            );
          })}
        </ul>
      </div>
      <div aria-hidden className="type-data relative mt-2 mr-2 ml-[7.25rem] h-4 text-xs text-muted tabular-nums">
        {ticks.map((tick, index) => (
          <span
            key={tick}
            className="absolute whitespace-nowrap"
            style={{ left: at(tick), transform: `translateX(${index === ticks.length - 1 ? -100 : -50}%)` }}
          >
            {number(tick, tick < 1 ? String(tick).length - 2 : 0)}
          </span>
        ))}
      </div>
    </figure>
  );
}

function Memory({ measured, results }: ChartProps) {
  const largest = Math.max(...measured.map(({ id }) => results[id].memoryMb));

  return (
    <figure>
      <figcaption>
        <h2 className="type-display text-xl">Memory used</h2>
        <p className="mt-1.5 text-sm text-muted">Shorter is better.</p>
      </figcaption>
      <ul className="mt-5">
        {measured.map(({ id, name, framework }) => {
          const { memoryMb } = results[id];
          const share = memoryMb === largest ? "the most of any" : `${number(largest / memoryMb, 1)}× less than the most`;
          return (
            <Row key={id} name={name} framework={framework} details={`${number(memoryMb, 1)} MB, ${share}`}>
              <span className="flex h-6 items-center gap-2.5">
                <span
                  className="h-4 rounded-r transition-[width] duration-500 motion-reduce:transition-none"
                  style={{ width: `calc((100% - 4.5rem) * ${(memoryMb / largest).toFixed(4)})`, minWidth: 2, background: colour(id) }}
                />
                <span className="type-data text-sm whitespace-nowrap tabular-nums">{number(memoryMb)} MB</span>
              </span>
            </Row>
          );
        })}
      </ul>
    </figure>
  );
}

function Table({ title, measured, results }: ChartProps & { title: string }) {
  return (
    <div className="mt-16 overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
      <table className="type-data w-full min-w-[46rem] text-right text-sm tabular-nums">
        <caption className="type-display mb-3 text-left text-xl">{title}</caption>
        <thead className="text-muted">
          <tr className="border-b border-ink">
            {["API", "Requests/s", "Median", "95th percentile", "99th percentile", "Errors", "Memory", "CPU"].map(
              (heading) => (
                <th key={heading} scope="col" className="py-2.5 font-normal first:text-left">
                  {heading}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {measured.map(({ id, name, framework }) => {
            const result = results[id];
            return (
              <tr key={id} className="border-b border-line">
                <th scope="row" className="py-2.5 text-left font-semibold">
                  <span className="mr-2.5 inline-block size-2 rounded-full" style={{ background: colour(id) }} />
                  <FrameworkIcon framework={framework} className="mr-2 inline-block size-4 align-[-0.15em]" />
                  {name} <span className="font-normal text-muted">{framework}</span>
                </th>
                <td>{number(result.rps)}</td>
                <td>{ms(result.p50)}</td>
                <td>{ms(result.p95)}</td>
                <td>{ms(result.p99)}</td>
                <td>{number(result.errorRate * 100, 2)}%</td>
                <td>{number(result.memoryMb)} MB</td>
                <td>{number(result.cpuPercent)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
