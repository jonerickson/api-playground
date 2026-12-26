"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Times } from "@/components/Playground";
import FrameworkIcon from "@/components/FrameworkIcon";
import RaceClock from "@/components/RaceClock";
import Segmented from "@/components/Segmented";
import Toggle from "@/components/Toggle";
import type { Reply } from "@/lib/client";
import { answered, comparable } from "@/lib/compare";
import { colour, languages, type LanguageId } from "@/lib/languages";
import { useReducedMotion } from "@/lib/motion";
import { useSlide } from "@/lib/order";
import type { Beam } from "@/lib/prism";
import { landing, placeOf, type Race } from "@/lib/race";
import { logScale, percent, percentile } from "@/lib/scale";

/** The least height, in pixels, that a row needs for its second line. */
const TWO_LINES = 46;

/** How many of the latest times each spectrum draws. */
const DRAWN = 40;

const SHARES = [0.5, 0.99];

/** The figures at the end of a row line up under one set of headings. Where there is no room, percentiles go. */
const FIGURES =
  "type-data ml-auto flex shrink-0 items-baseline justify-end gap-2 text-right text-sm whitespace-nowrap tabular-nums";
const PERCENTILE = "w-10 last:w-11 max-lg:hidden @max-[24rem]:hidden";

type Props = {
  beams: Beam[];
  order: LanguageId[];
  /** Whether the quickest is at the top, instead of the usual order. */
  byTime: boolean;
  onByTime: (byTime: boolean) => void;
  replies: Partial<Record<LanguageId, Reply>>;
  times: Times;
  verdict: string[];
  sending: boolean;
  onToggle: (id: LanguageId) => void;
  race: Race | null;
  /** Starts the replay, or stops it. Missing until there is something to replay. */
  onReplay?: () => void;
  sound: boolean;
  onSound: (sound: boolean) => void;
};

const PLACES: Record<string, string> = { one: "st", two: "nd", few: "rd", other: "th" };
const plural = new Intl.PluralRules("en", { type: "ordinal" });
const ordinal = (place: number) => `${place}${PLACES[plural.select(place)]}`;

/** Where the beams land. Each request leaves a line at the time it took, so repeats build a spectrum. */
export default function Detectors(props: Props) {
  const { beams, order, byTime, onByTime, replies, times, verdict, sending, onToggle, race, onReplay, sound, onSound } = props;
  const rows = useRef<HTMLUListElement>(null);
  const still = useReducedMotion();
  useSlide(rows, order.join(), still);

  const compact = useCompact(rows, languages.length);

  const drawn = (id: LanguageId) => (times[id] ?? []).slice(-DRAWN);
  const scale = logScale(languages.flatMap(({ id }) => drawn(id)));

  // With many APIs the rows close up, so that they stay beside the prism.
  const dense = languages.length > 5;

  return (
    <div className="@container flex min-w-0 flex-col lg:justify-center">
      <div className="mb-5 short:mb-3 flex items-center justify-end gap-3 text-sm max-lg:mt-10 max-lg:mb-3 max-sm:justify-start">
        <span className="mr-auto whitespace-nowrap text-muted @max-[29rem]:sr-only">{tally(times)}</span>
        <span aria-hidden>Order</span>
        <Segmented
          label="Order"
          value={byTime ? "time" : "language"}
          options={[
            { value: "language", label: "By language" },
            { value: "time", label: "Fastest first" },
          ]}
          onChange={(value) => onByTime(value === "time")}
        />
      </div>
      <div aria-hidden className={`${FIGURES} mb-1 pr-3 text-xs text-muted max-lg:hidden`}>
        <span>Latest, ms</span>
        {race ? (
          <span className="w-10 @min-[24rem]:w-23">Place</span>
        ) : (
          SHARES.map((share) => (
            <span key={share} className={PERCENTILE}>
              p{share * 100}
            </span>
          ))
        )}
      </div>
      {/* On a wide screen its size comes from the window, never from its rows, which adapt to it. */}
      <ul
        ref={rows}
        style={{ "--rows": languages.length } as CSSProperties}
        className="relative flex flex-col rounded-lg border border-line bg-surface lg:max-h-[calc(var(--rows)*5.5rem)] lg:min-h-[calc(var(--rows)*1.75rem)] lg:flex-1 lg:[contain:size]"
      >
        {order.map((id) => {
          const { name, framework } = languages.find((language) => language.id === id)!;
          const state = beams.find((beam) => beam.id === id)?.state ?? "off";
          const reply = state === "off" ? undefined : replies[id];
          const raced = race?.times[id];
          const landed = !race && (state === "arrived" || state === "different");
          return (
            <li
              key={id}
              style={{ "--beam": colour(id) } as CSSProperties}
              className={`relative flex flex-col justify-center border-b border-line ${dense ? "py-2.5" : "py-4"} lg:min-h-7 lg:flex-1 lg:py-0 pr-3 pl-5 max-lg:pl-3 first:rounded-t-lg last:rounded-b-lg last:border-0 bg-surface ${landed ? "lit" : ""}`}
            >
              {race && raced !== undefined && (
                <span
                  aria-hidden
                  className="lit lands pointer-events-none absolute inset-0 rounded-[inherit]"
                  style={{ animationDelay: `${landing(race, raced)}ms` }}
                />
              )}
              <span
                data-beam-target={id}
                aria-hidden
                className="absolute top-1/2 -left-[5.5px] size-2.5 max-lg:hidden -translate-y-1/2 rounded-full border-2 border-page"
                style={{ background: state === "off" ? "var(--line)" : colour(id) }}
              />
              <div className={`flex items-center gap-3 lg:leading-5 ${compact ? "pb-1" : ""}`}>
                <Toggle
                  label={`Send to ${name} with ${framework}`}
                  checked={state !== "off"}
                  onChange={() => onToggle(id)}
                  disabled={sending}
                  colour={colour(id)}
                />
                <FrameworkIcon framework={framework} className={`-mr-1 size-4.5 ${state === "off" ? "text-muted" : ""}`} />
                <p className={`type-data min-w-0 truncate ${state === "off" ? "text-muted" : ""}`}>
                  <span className="font-semibold">{name}</span>{" "}
                  <span className="text-sm text-muted">{framework}</span>
                </p>
                {race && raced !== undefined ? (
                  <p className={FIGURES}>
                    <RaceClock race={race} ms={raced} />
                    <span
                      className="lands w-10 font-semibold @min-[24rem]:w-23"
                      style={{ animationDelay: `${landing(race, raced)}ms` }}
                    >
                      {ordinal(placeOf(race, id))}
                    </span>
                  </p>
                ) : state === "off" || (reply && !comparable(reply)) ? (
                  <p className={`${FIGURES} text-muted`}>
                    {!reply ? "Off" : answered(reply) ? "Rate limited" : "No answer"}
                  </p>
                ) : (
                  <p className={FIGURES}>
                    <span className="w-8 text-muted @max-[29rem]:hidden">{reply?.status}</span>
                    <span className="w-12 text-base font-semibold">
                      {reply ? reply.ms.toFixed(1) : <span className="text-muted">{state === "waiting" ? "…" : "–"}</span>}
                    </span>
                    <span className="text-muted lg:hidden @max-[22rem]:hidden">ms</span>
                    {SHARES.map((share) => (
                      <span key={share} className={PERCENTILE}>
                        <span className="sr-only">p{share * 100} </span>
                        {figure(times[id], share)}
                      </span>
                    ))}
                  </p>
                )}
              </div>
              {compact ? (
                <Spectrum
                  times={drawn(id)}
                  position={scale.position}
                  colour={colour(id)}
                  size="absolute right-3 bottom-[3px] left-5 h-1"
                />
              ) : (
                <div className="mt-1.5 flex items-center gap-3 lg:mt-0.5">
                  <Spectrum
                    times={drawn(id)}
                    position={scale.position}
                    colour={colour(id)}
                    size={`relative flex-1 ${dense ? "h-2" : "h-3"} lg:h-[clamp(0.375rem,0.65svh,0.75rem)]`}
                  />
                  <p className="type-data flex w-32 shrink-0 justify-between text-xs whitespace-nowrap text-muted tabular-nums lg:hidden">
                    {SHARES.map((share) => (
                      <span key={share}>
                        p{share * 100} <span className="text-ink">{figure(times[id], share)}</span>
                      </span>
                    ))}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div aria-hidden className="type-data relative mt-1.5 mr-3 ml-5 h-4 max-lg:mr-[9.5rem] max-lg:ml-3 text-[0.6875rem] text-muted tabular-nums">
        {scale.ticks.map((tick, index) => (
          <span
            key={tick}
            className="absolute whitespace-nowrap"
            style={{
              left: percent(scale.position(tick)),
              transform: `translateX(${index === 0 ? 0 : index === scale.ticks.length - 1 ? -100 : -50}%)`,
            }}
          >
            {tick} ms
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mt-5 text-sm short:mt-3">
        {!still && (
          <button
            type="button"
            onClick={onReplay}
            disabled={!onReplay}
            className="type-data flex items-center gap-2.5 rounded-md border border-ink bg-page px-3.5 py-2 font-semibold hover:bg-ink hover:text-page disabled:pointer-events-none disabled:border-line disabled:text-muted"
          >
            <svg viewBox="0 0 10 10" className="size-2.5" fill="currentColor" aria-hidden>
              <path d={race ? "M0 0H10V10H0Z" : "M1 0 10 5 1 10Z"} />
            </svg>
            {race ? "Stop the replay" : "Replay in slow motion"}
          </button>
        )}
        <div className="flex items-center gap-3">
          <Toggle id="sound" checked={sound} onChange={onSound} />
          <label htmlFor="sound" className="cursor-pointer">
            Sound
          </label>
        </div>
      </div>
      {/* Last, so that the room kept for a longer message is not a gap in the middle. On a wide screen that room
          never changes, because the list above would give up its height to a message that grew. */}
      <p aria-live="polite" className={`type-display mt-5 min-h-19 short:mt-3 lg:h-19 lg:short:h-17 lg:short:min-h-0 [font-stretch:100%] ${verdict.length > 1 ? "text-base leading-snug short:text-sm" : "text-xl"}`}>
        {verdict.map((finding) => (
          <span key={finding} className="block text-pretty not-first:mt-1">
            {finding}
          </span>
        ))}
      </p>
    </div>
  );
}

/** Whether the rows, which share the height of the window, are too short for two lines each. */
function useCompact(list: RefObject<HTMLElement | null>, count: number) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!list.current) return;
    // Rows shrink to fit only on a wide screen. Elsewhere they are always tall enough.
    const resize = new ResizeObserver(([entry]) => setCompact(entry.contentRect.height / count < TWO_LINES));
    resize.observe(list.current);
    return () => resize.disconnect();
  }, [list, count]);
  return compact;
}

/** A dash until there is something to say, so that nothing moves as answers land. */
const figure = (times: number[] = [], share: number) => (times.length > 0 ? percentile(times, share).toFixed(1) : "–");

/** How many times each API has been timed, such as "25 requests each". */
function tally(times: Times) {
  const counts = Object.values(times).map(({ length }) => length);
  if (counts.length === 0) return "";
  const [least, most] = [Math.min(...counts), Math.max(...counts)];
  return `${least === most ? "" : `${least} to `}${most} ${most === 1 ? "request" : "requests"} each`;
}

type SpectrumProps = { times: number[]; position: (ms: number) => number; colour: string; size: string };

function Spectrum({ times, position, colour, size }: SpectrumProps) {
  return (
    <div aria-hidden className={`overflow-hidden rounded-[2px] bg-line/50 ${size}`}>
      {times.map((ms, index) => {
        const latest = index === times.length - 1;
        return (
          <span
            key={index}
            className={`absolute inset-y-0 -ml-px ${latest ? "spectral-line w-[3px]" : "w-px"}`}
            style={{
              left: percent(position(ms)),
              background: latest ? "var(--ink)" : colour,
              boxShadow: latest ? `0 0 10px 2px ${colour}` : undefined,
              opacity: latest ? 1 : 0.8,
            }}
          />
        );
      })}
    </div>
  );
}
