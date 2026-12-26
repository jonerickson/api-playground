import type { Metadata } from "next";
import ApiName from "@/components/ApiName";
import OutcomeMark from "@/components/OutcomeMark";
import data from "@/data/stress.json";
import { colour, label, languages, type LanguageId } from "@/lib/languages";
import type { Outcome, Stress } from "@/lib/stress";

export const metadata: Metadata = { title: "Under stress" };

const { measuredAt, cases, results } = data as Stress;
const tested = languages.filter(({ id }) => id in results);
const untested = languages.filter((language) => !tested.includes(language));

const OUTCOMES: { outcome: Outcome["outcome"]; name: string; meaning: string }[] = [
  { outcome: "coped", name: "Coped", meaning: "gave a clear answer" },
  { outcome: "odd", name: "Odd", meaning: "survived, but answered badly" },
  { outcome: "failed", name: "Failed", meaning: "crashed, hung or lost work" },
];
const nameOf = (outcome: Outcome["outcome"]) => OUTCOMES.find((option) => option.outcome === outcome)?.name;

const outcomeOf = (api: LanguageId, id: string): Outcome | undefined => results[api]?.[id];

/** Such as "9 coped, 2 odd, 1 failed". */
function tally(outcomes: (Outcome | undefined)[]) {
  return OUTCOMES.map(({ outcome, name }) => ({ name, count: outcomes.filter((result) => result?.outcome === outcome).length }))
    .filter(({ count }) => count > 0)
    .map(({ name, count }) => `${count} ${name.toLowerCase()}`)
    .join(", ");
}

export default function StressPage() {
  return (
    <>
      <h1 className="type-display mt-6 text-[clamp(1.75rem,4.2vw,4rem)] sm:mt-10">What happens when it goes wrong?</h1>
      <p className="mt-4 max-w-2xl text-muted">
        Speed is only half of it. Each API was given trouble on purpose, and this is what it did.
      </p>

      {cases.length === 0 || tested.length === 0 ? (
        <p className="mt-10 max-w-2xl border-t border-line pt-8">
          Nothing has been tested yet. Run <code className="type-data text-sm">node conformance/stress.mjs</code> to fill
          this page, then build it again.
        </p>
      ) : (
        <>
          {untested.length > 0 && (
            <p className="mt-4 max-w-2xl">
              Not tested yet: {new Intl.ListFormat("en").format(untested.map(label))}. Run{" "}
              <code className="type-data text-sm">node conformance/stress.mjs</code> to test every API.
            </p>
          )}
          <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            {OUTCOMES.map(({ outcome, name, meaning }) => (
              <li key={outcome} className="flex items-center gap-2">
                <OutcomeMark outcome={outcome} />
                <span>
                  <span className="font-semibold">{name}</span> <span className="text-muted">{meaning}</span>
                </span>
              </li>
            ))}
          </ul>
          <Grid />
          <CaseList />
          <p className="mt-8 text-sm text-muted">
            Tested on{" "}
            {new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(measuredAt))}.
          </p>
        </>
      )}
    </>
  );
}

function Result({ result }: { result: Outcome | undefined }) {
  if (!result) return <span className="text-muted">Not tested</span>;
  return (
    <span className="flex gap-2 [&>svg]:mt-0.5">
      <OutcomeMark outcome={result.outcome} />
      <span className="min-w-0">
        <span className={`block ${result.outcome === "coped" ? "" : "font-semibold"}`}>{nameOf(result.outcome)}</span>
        <span className="block text-xs text-pretty break-words text-muted">{result.note}</span>
      </span>
    </span>
  );
}

/** Every API by every case, where there is room for it. */
function Grid() {
  return (
    <div className="mt-8 overflow-x-auto max-lg:hidden" tabIndex={0} role="region" aria-label="Every API in every case">
      <table className="w-full table-fixed text-left text-sm" style={{ minWidth: `${10 + cases.length * 7.5}rem` }}>
        <thead className="align-top">
          <tr className="border-b border-ink">
            <th scope="col" className="sticky left-0 z-10 w-40 bg-page">
              <span className="sr-only">API</span>
            </th>
            {cases.map(({ id, name, description }) => (
              <th key={id} scope="col" className="py-3 pr-4 font-normal">
                <span className="type-data block font-semibold">{name}</span>
                <span className="mt-1 block text-xs text-pretty text-muted">{description}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="align-top">
          {tested.map((api) => (
            <tr key={api.id} className="border-b border-line">
              <th scope="row" className="sticky left-0 z-10 bg-page py-3 pr-4 font-normal">
                <span className="block border-l-2 pl-3" style={{ borderColor: colour(api.id) }}>
                  <ApiName api={api} />
                </span>
              </th>
              {cases.map(({ id }) => (
                <td key={id} className="py-3 pr-4">
                  <Result result={outcomeOf(api.id, id)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The same results on a narrow screen: a case at a time, opened to read what each API did. */
function CaseList() {
  return (
    <div className="mt-8 border-t border-ink lg:hidden">
      {cases.map(({ id, name, description }) => (
        <details key={id} className="group border-b border-line">
          <summary className="flex list-none items-start gap-3 py-4 [&::-webkit-details-marker]:hidden">
            <svg viewBox="0 0 10 10" className="mt-1.5 size-2.5 shrink-0 group-open:rotate-90" fill="currentColor" aria-hidden>
              <path d="M1 0 10 5 1 10Z" />
            </svg>
            <span>
              <span className="type-data block font-semibold">{name}</span>
              <span className="mt-0.5 block text-sm text-muted">{description}</span>
              <span className="type-data mt-1.5 block text-sm">{tally(tested.map((api) => outcomeOf(api.id, id)))}</span>
            </span>
          </summary>
          <ul className="grid pb-3 text-sm sm:grid-cols-2 sm:gap-x-8">
            {tested.map((api) => (
              <li key={api.id} className="grid grid-cols-[8.5rem_1fr] gap-3 border-t border-line py-2.5">
                <span className="self-start border-l-2 pl-3" style={{ borderColor: colour(api.id) }}>
                  <ApiName api={api} />
                </span>
                <Result result={outcomeOf(api.id, id)} />
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
