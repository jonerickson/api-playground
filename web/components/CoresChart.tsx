import type { CSSProperties } from "react";
import ApiName from "@/components/ApiName";
import Figures from "@/components/Figures";
import type { Benchmarks } from "@/lib/benchmarks";
import { number, share } from "@/lib/format";
import { colour, type Language } from "@/lib/languages";
import { percent } from "@/lib/scale";

type Props = { measured: Language[] } & NonNullable<Benchmarks["cores"]>;

const ROW =
  "grid grid-cols-[minmax(0,1fr)_repeat(var(--steps),4.75rem)] items-center gap-x-3 lg:grid-cols-[9rem_repeat(var(--counts),4.5rem)_minmax(0,1fr)_repeat(var(--steps),5.5rem)] lg:gap-x-6";
const TRACK = "relative max-lg:order-last max-lg:col-span-full max-lg:mr-3";
const FIGURE = "type-data text-right text-sm tabular-nums";

const withCores = (count: number) => `${count} ${count === 1 ? "core" : "cores"}`;

/** How many times faster each API gets, on one scale, with a mark for each number of cores. */
export default function CoresChart({ measured, cores, results }: Props) {
  const [fewest, ...more] = cores;
  const gain = (id: string, index: number) => results[id][index].rps / Math.max(results[id][0].rps, 0.01);
  const largest = Math.max(
    (more.at(-1) ?? fewest) / fewest,
    ...measured.flatMap(({ id }) => cores.map((_, index) => gain(id, index))),
  );
  const at = (times: number) => percent(times / largest);
  const lines = Array.from({ length: Math.floor(largest) }, (_, index) => index + 1);
  const columns = { "--counts": cores.length, "--steps": more.length } as CSSProperties;

  return (
    <>
      <div style={columns} className="mt-6">
        <div aria-hidden className={`${ROW} text-xs text-muted`}>
          <span />
          {cores.map((count) => (
            <span key={count} className="type-data text-right max-lg:hidden">
              {withCores(count)}
            </span>
          ))}
          <span className={`type-data h-4 max-lg:mt-2 ${TRACK}`}>
            {lines.map((times) => (
              <span key={times} className="absolute -translate-x-1/2" style={{ left: at(times) }}>
                {times}×
              </span>
            ))}
          </span>
          {more.map((count, index) => (
            <span key={count} className="type-data text-right">
              {cores[index]} to {withCores(count)}
            </span>
          ))}
        </div>
        <ul className="mt-2">
          {measured.map((api) => (
            <li key={api.id} className={`${ROW} border-t border-line py-2.5 lg:py-1.5`}>
              <ApiName api={api} />
              {cores.map((count, index) => (
                <span key={count} className={`${FIGURE} max-lg:hidden`}>
                  <span className="sr-only">With {withCores(count)}, </span>
                  {number(results[api.id][index].rps)}
                  <span className="text-xs text-muted">/s</span>
                </span>
              ))}
              <span aria-hidden className={`h-11 ${TRACK}`} style={{ color: colour(api.id) }}>
                {lines.map((times) => (
                  <span key={times} className="absolute inset-y-0 w-px bg-line" style={{ left: at(times) }} />
                ))}
                <span
                  className="absolute top-1/2 h-1 -translate-y-1/2 rounded-r bg-current"
                  style={{ width: at(gain(api.id, cores.length - 1)) }}
                />
                {more.map((count, index) => (
                  <span
                    key={count}
                    className="absolute top-1/2 h-4 w-[3px] -translate-1/2 bg-current ring-2 ring-page"
                    style={{ left: at(gain(api.id, index + 1)) }}
                  >
                    {/* Above and below in turn, so that two marks in one place can both be read. */}
                    <span
                      className={`type-data absolute left-1/2 -translate-x-1/2 text-[0.6875rem] leading-none font-semibold text-ink ${index % 2 ? "top-full mt-0.5" : "bottom-full mb-0.5"}`}
                    >
                      {count}
                    </span>
                  </span>
                ))}
              </span>
              {more.map((count, index) => (
                <span key={count} className={`${FIGURE} font-semibold`}>
                  <span className="sr-only">
                    From {cores[index]} to {withCores(count)},{" "}
                  </span>
                  {number(results[api.id][index + 1].rps / Math.max(results[api.id][index].rps, 0.01), 2)}×
                </span>
              ))}
              {results[api.id].some(({ errorRate }) => errorRate > 0) && (
                <span className="order-last col-span-full text-xs">
                  Some requests failed with{" "}
                  {new Intl.ListFormat("en").format(
                    cores.flatMap((count, index) => {
                      const { errorRate } = results[api.id][index];
                      return errorRate > 0 ? `${withCores(count)} (${share(errorRate)})` : [];
                    }),
                  )}
                  .
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <Figures
        tables={[
          {
            title: "Requests answered each second, and how much of a core was used",
            headings: cores.flatMap((count) => [withCores(count), "CPU", "Failed"].map((name, index) => (index ? `${name}, ${count}` : name))),
            rows: measured.map((api) => ({
              api,
              cells: results[api.id].flatMap(({ rps, cpuPercent, errorRate }) => [
                number(rps),
                `${number(cpuPercent)}%`,
                share(errorRate),
              ]),
            })),
          },
        ]}
      />
    </>
  );
}
