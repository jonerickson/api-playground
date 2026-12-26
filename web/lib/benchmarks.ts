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

export type Startup = {
  /** From starting the container to its first good answer. */
  firstAnswerMs: number;
  imageMb: number;
  /** Before it has answered anything but its health check. */
  idleMemoryMb: number;
};

export type Step = { rps: number; p50: number; p99: number; errorRate: number };

export type Benchmarks = {
  measuredAt: string;
  machine: { cpu: string; docker: string };
  settings: { connections: number; seconds: number; runs: number; books: number; cpus: number; memoryMb: number };
  scenarios: { id: string; name: string; description: string }[];
  /** By API id, as results are. An API added since the last run is in neither. */
  versions: Record<string, string>;
  results: Record<string, Record<string, Measurement>>;
  /** By API id. These four are missing from results measured before they existed. */
  startup?: Record<string, Startup>;
  /** Requests answered in each second after the first load began, straight after a cold start. */
  warmUp?: Record<string, number[]>;
  /** One measurement for each number of clients, in the same order. */
  ramp?: { clients: number[]; results: Record<string, Step[]> };
  /** One measurement for each number of cores, in the same order. */
  cores?: { cores: number[]; results: Record<string, { rps: number; cpuPercent: number; errorRate: number }[]> };
};

/** The APIs that the last run measured in every scenario. */
export const measuredIn = ({ scenarios, results }: Benchmarks) =>
  languages.filter(({ id }) => scenarios.every((scenario) => id in results[scenario.id]));
