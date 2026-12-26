import ApiName from "@/components/ApiName";
import type { Startup } from "@/lib/benchmarks";
import { number } from "@/lib/format";
import { colour, type Language } from "@/lib/languages";
import { percent } from "@/lib/scale";

const COLUMNS: { heading: string; key: keyof Startup; format: (value: number) => string }[] = [
  { heading: "First answer", key: "firstAnswerMs", format: (value) => `${number(value / 1000, 2)} s` },
  { heading: "Image size", key: "imageMb", format: (value) => `${number(value)} MB` },
  { heading: "Idle memory", key: "idleMemoryMb", format: (value) => `${number(value)} MB` },
];

/** Three bars for each API. Each column has a scale of its own, set by its largest. */
export default function StartupChart({ measured, results }: { measured: Language[]; results: Record<string, Startup> }) {
  const largest = (key: keyof Startup) => Math.max(...measured.map(({ id }) => results[id][key]), 0.01);

  return (
    <table className="type-data mt-6 w-full table-fixed text-left text-sm tabular-nums">
      <thead className="text-xs text-muted">
        <tr>
          <th scope="col" className="w-[7rem] pb-2 font-normal sm:w-[10rem]">
            <span className="sr-only">API</span>
          </th>
          {COLUMNS.map(({ heading }) => (
            <th key={heading} scope="col" className="pb-2 pl-3 font-normal sm:pl-8">
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {measured.map((api) => (
          <tr key={api.id} className="border-t border-line">
            <th scope="row" className="py-2 font-normal">
              <ApiName api={api} />
            </th>
            {COLUMNS.map(({ key, format }) => (
              <td key={key} className="py-2 pl-3 sm:pl-8">
                {format(results[api.id][key])}
                <span
                  aria-hidden
                  className="mt-1 block h-2 min-w-0.5 rounded-r"
                  style={{ width: percent(results[api.id][key] / largest(key)), background: colour(api.id) }}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
