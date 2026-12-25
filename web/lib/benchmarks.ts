import { languages } from "./languages";

export type Measurement = {
  rps: number;
  p50: number;
  p95: number;
  p99: number;
  errorRate: number;
  memoryMb: number;
  cpuPercent: number;
};

export type Benchmarks = {
  measuredAt: string;
  machine: { cpu: string; docker: string };
  settings: { connections: number; seconds: number; runs: number; books: number; cpus: number; memoryMb: number };
  scenarios: { id: string; name: string; description: string }[];
  /** By API id, as results are. An API added since the last run is in neither. */
  versions: Record<string, string>;
  results: Record<string, Record<string, Measurement>>;
};

/** The APIs that the last run measured in every scenario. */
export const measuredIn = ({ scenarios, results }: Benchmarks) =>
  languages.filter(({ id }) => scenarios.every((scenario) => id in results[scenario.id]));
