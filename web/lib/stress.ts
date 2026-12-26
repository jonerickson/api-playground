/** How an API coped with one kind of trouble. */
export type Outcome = {
  /** Coped: a clear answer. Odd: survived, but answered badly. Failed: crashed, hung or lost work. */
  outcome: "coped" | "odd" | "failed";
  /** What it did, in a few plain words, such as "413 in 12 ms". */
  note: string;
};

/** What conformance/stress.mjs writes to data/stress.json. */
export type Stress = {
  measuredAt: string;
  cases: { id: string; name: string; description: string }[];
  /** By API id, then case id. */
  results: Record<string, Record<string, Outcome>>;
};
