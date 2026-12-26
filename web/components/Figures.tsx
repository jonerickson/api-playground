import type { ReactNode } from "react";
import { colour, label, type Language } from "@/lib/languages";

type Table = {
  title: string;
  headings: string[];
  rows: { api: Language; cells: ReactNode[] }[];
};

/** Every number behind a chart, for reading exactly and without seeing the chart. */
export default function Figures({ tables }: { tables: Table[] }) {
  return (
    <details className="group mt-6">
      <summary className="type-data inline-flex list-none items-center gap-2.5 rounded-md border border-line bg-surface px-3 py-1.5 text-sm hover:border-muted [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 10 10" className="size-2 group-open:rotate-90" fill="currentColor" aria-hidden>
          <path d="M1 0 10 5 1 10Z" />
        </svg>
        All the figures
      </summary>
      {tables.map(({ title, headings, rows }) => (
        <div key={title} className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="type-data min-w-full text-right text-xs tabular-nums">
            <caption className="mb-1 text-left text-sm font-semibold">{title}</caption>
            <thead className="text-muted">
              <tr className="border-b border-ink">
                {["API", ...headings].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="py-2 pl-4 font-normal whitespace-nowrap first:sticky first:left-0 first:bg-page first:pl-0 first:text-left"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ api, cells }) => (
                <tr key={api.id} className="border-b border-line">
                  <th scope="row" className="sticky left-0 bg-page py-2 text-left font-semibold whitespace-nowrap">
                    <span className="mr-2 inline-block size-2 rounded-full" style={{ background: colour(api.id) }} />
                    {label(api)}
                  </th>
                  {cells.map((cell, index) => (
                    <td key={index} className="py-2 pl-4 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </details>
  );
}
