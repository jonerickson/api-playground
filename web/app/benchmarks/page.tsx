import type { Metadata } from "next";
import BenchmarkCharts from "@/components/BenchmarkCharts";
import CoresChart from "@/components/CoresChart";
import RampCharts from "@/components/RampCharts";
import Section from "@/components/Section";
import StartupChart from "@/components/StartupChart";
import WarmUpCharts from "@/components/WarmUpCharts";
import data from "@/data/benchmarks.json";
import { measuredIn, type Benchmarks } from "@/lib/benchmarks";
import { label, languages } from "@/lib/languages";

export const metadata: Metadata = { title: "Benchmarks" };

const benchmarks: Benchmarks = data;
const measured = measuredIn(benchmarks);
const unmeasured = languages.filter((language) => !measured.includes(language));

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export default function BenchmarksPage() {
  const { measuredAt, machine, settings, versions, scenarios, startup, warmUp, ramp, cores } = benchmarks;
  const date = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(measuredAt));

  return (
    <>
      <h1 className="type-display mt-6 text-[clamp(1.75rem,4.2vw,4rem)] sm:mt-10">How fast is each one?</h1>
      <p className="mt-4 max-w-2xl text-muted">
        Each API ran alone, with one processor core and {settings.memoryMb} MB of memory, while {settings.connections}{" "}
        clients sent requests as fast as it could answer them
        {ramp || cores ? ", except where a chart compares other numbers of clients or cores" : ""}.
      </p>

      {unmeasured.length > 0 && (
        <p className="mt-4 max-w-2xl">
          Not measured yet: {new Intl.ListFormat("en").format(unmeasured.map(label))}. Run{" "}
          <code className="type-data text-sm">./bench/run.sh</code> to measure every API.
        </p>
      )}

      {measured.length > 0 && <BenchmarkCharts benchmarks={benchmarks} measured={measured} />}

      {startup && (
        <Section
          title="Starting up"
          about="From starting the container to its first good answer, the size of its image, and the memory it holds before any work. Shorter is better."
          results={startup}
        >
          {(measured) => <StartupChart measured={measured} results={startup} />}
        </Section>
      )}

      {warmUp && (
        <Section
          title="Warming up"
          about="Some languages compile busy code as they run, so they begin slowly. Each chart follows one API answering mixed requests from a cold start, as a share of its own top speed. Choose a second to compare them at."
          results={warmUp}
        >
          {(measured) => <WarmUpCharts measured={measured} results={warmUp} />}
        </Section>
      )}

      {ramp && (
        <Section
          title="As more clients arrive"
          about="Past some number of clients an API gets no faster, and each request only waits longer. Here the clients all read one book. Pick out an API, or point at its line. A cross marks where requests failed."
          results={ramp.results}
        >
          {(measured) => <RampCharts measured={measured} clients={ramp.clients} results={ramp.results} />}
        </Section>
      )}

      {cores && (
        <Section
          title="With more cores"
          about={`Twice the cores would ideally give twice the speed, so 2× is perfect for each doubling. The bars show how many times faster each API read one book than with ${plural(cores.cores[0], "core")}, with a mark at ${new Intl.ListFormat("en").format(cores.cores.slice(1).map(String))}.`}
          results={cores.results}
        >
          {(measured) => <CoresChart measured={measured} {...cores} />}
        </Section>
      )}

      <section className="mt-16 grid gap-x-16 gap-y-8 border-t border-line pt-8 lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)]">
        <div>
          <h2 className="type-display text-2xl">What these numbers mean</h2>
          <p className="mt-4">
            They compare these particular setups, not the languages in general. Framework, database library and server
            all count as much as the language does, and a different machine would give different numbers.
          </p>
          <p className="mt-3">
            Each API has only one core here{cores ? ", except where more cores are compared" : ""}. One core hides what
            Phoenix does best, which is spreading its work over many.
          </p>
          <p className="mt-3 text-muted">
            Each result for the {scenarios.length} kinds of request is the median of {plural(settings.runs, "run")} of {plural(settings.seconds, "second")} after a
            warm-up. Measured on {date}, on {machine.cpu} with Docker {machine.docker}.
          </p>
        </div>
        <dl className="type-data grid content-start gap-y-2 self-start text-sm sm:max-w-sm">
          {measured.map(({ id, name, framework }) => (
            <div key={id} className="flex justify-between gap-6 border-b border-line pb-2">
              <dt>
                {name} <span className="text-muted">{framework}</span>
              </dt>
              <dd className="tabular-nums">{versions[id]}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
