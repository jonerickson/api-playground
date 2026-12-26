import type { LanguageId } from "./languages";

/** Real times, replayed slowly enough to see. Every beam is slowed by the same amount. */
export type Race = {
  /** When it began, on the clock of performance.now(). */
  start: number;
  times: Partial<Record<LanguageId, number>>;
  slowest: number;
};

/** The white light reaches the prism first. Then the slowest beam takes DURATION to land. */
export const LEAD = 450;
const DURATION = 4000;
/** Long enough afterwards to read the places. */
const HOLD = 2200;

export const LENGTH = LEAD + DURATION + HOLD;

export function createRace(times: Race["times"]): Race {
  return { start: performance.now(), times, slowest: Math.max(...Object.values(times), 0.01) };
}

/** Milliseconds from the start of the replay until a time is reached. */
export const landing = (race: Race, ms: number) => LEAD + (ms / race.slowest) * DURATION;

/** How far the light has come, as a time that was really measured. */
export const elapsed = (race: Race, now: number) => (Math.max(now - race.start - LEAD, 0) / DURATION) * race.slowest;

export const slowdown = (race: Race) => Math.round(DURATION / race.slowest);

export function placeOf(race: Race, id: LanguageId) {
  const own = race.times[id] ?? Infinity;
  return Object.values(race.times).filter((ms) => ms < own).length + 1;
}
