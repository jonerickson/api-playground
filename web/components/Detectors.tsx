"use client";

import { useRef, type CSSProperties } from "react";
import type { Times } from "@/components/Playground";
import Segmented from "@/components/Segmented";
import Toggle from "@/components/Toggle";
import type { Reply } from "@/lib/client";
import { answered, comparable } from "@/lib/compare";
import { colour, languages, type LanguageId } from "@/lib/languages";
import { useReducedMotion } from "@/lib/motion";
import { useSlide } from "@/lib/order";
import type { Beam } from "@/lib/prism";
import { logScale, percent, percentile } from "@/lib/scale";

/** How many of the latest times each spectrum draws. */
const DRAWN = 40;

type Props = {
  beams: Beam[];
  order: LanguageId[];
  /** Whether the quickest is at the top, instead of the usual order. */
  byTime: boolean;
  onByTime: (byTime: boolean) => void;
  replies: Partial<Record<LanguageId, Reply>>;
  times: Times;
  verdict: string;
  sending: boolean;
  onToggle: (id: LanguageId) => void;
};

/** Where the beams land. Each request leaves a line at the time it took, so repeats build a spectrum. */
export default function Detectors(props: Props) {
  const { beams, order, byTime, onByTime, replies, times, verdict, sending, onToggle } = props;
  const rows = useRef<HTMLUListElement>(null);
  useSlide(rows, order.join(), useReducedMotion());

  const drawn = (id: LanguageId) => (times[id] ?? []).slice(-DRAWN);
  const scale = logScale(languages.flatMap(({ id }) => drawn(id)));

  // With many APIs the rows close up, so that they stay beside the prism.
  const dense = languages.length > 5;

  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-center gap-3 text-sm">
        <span className="mr-auto text-muted max-sm:hidden">{tally(times)}</span>
        <span aria-hidden className="max-sm:hidden">Order</span>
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
      <ul ref={rows} className="relative rounded-lg border border-line bg-surface">
        {order.map((id) => {
          const { name, framework } = languages.find((language) => language.id === id)!;
          const state = beams.find((beam) => beam.id === id)?.state ?? "off";
          const reply = state === "off" ? undefined : replies[id];
          const landed = state === "arrived" || state === "different";
          return (
            <li
              key={id}
              style={{ "--beam": colour(id) } as CSSProperties}
              className={`relative border-b border-line ${dense ? "py-2" : "py-3"} pr-3 pl-5 first:rounded-t-lg last:rounded-b-lg last:border-0 bg-surface ${landed ? "lit" : ""}`}
            >
              <span
                data-beam-target={id}
                aria-hidden
                className="absolute top-1/2 -left-[5.5px] size-2.5 -translate-y-1/2 rounded-full border-2 border-page"
                style={{ background: state === "off" ? "var(--line)" : colour(id) }}
              />
              <div className="flex items-center gap-3">
                <Toggle
                  label={`Send to ${name} with ${framework}`}
                  checked={state !== "off"}
                  onChange={() => onToggle(id)}
                  disabled={sending}
                  colour={colour(id)}
                />
                <p className={`type-data min-w-0 truncate ${state === "off" ? "text-muted" : ""}`}>
                  <span className="font-semibold">{name}</span>{" "}
                  <span className="block text-sm text-muted sm:inline">{framework}</span>
                </p>
                <p className="type-data ml-auto shrink-0 text-sm whitespace-nowrap tabular-nums">
                  {reply && comparable(reply) ? (
                    <>
                      <span className="mr-3 text-muted">{reply.status}</span>
                      <span className="text-base font-semibold">{reply.ms.toFixed(1)}</span> ms
                    </>
                  ) : (
                    <span className="text-muted">
                      {reply ? (answered(reply) ? "Rate limited" : "No answer") : state === "waiting" ? "Waiting" : state === "off" ? "Off" : ""}
                    </span>
                  )}
                </p>
              </div>
              <div className={`items-center gap-3 sm:flex ${dense ? "mt-1.5" : "mt-2.5"}`}>
                <Spectrum times={drawn(id)} position={scale.position} colour={colour(id)} dense={dense} />
                <Summary times={times[id] ?? []} />
              </div>
            </li>
          );
        })}
      </ul>

      <div aria-hidden className="type-data relative mt-1.5 mr-3 ml-5 h-4 sm:mr-[10.5rem] text-[0.6875rem] text-muted tabular-nums">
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

      <p aria-live="polite" className="type-display mt-5 min-h-[2.8em] text-xl [font-stretch:100%]">
        {verdict}
      </p>
    </div>
  );
}

/** Always there, with dashes until there is something to say, so that no row changes size as answers land. */
function Summary({ times }: { times: number[] }) {
  const figure = (share: number) => (times.length > 0 ? percentile(times, share).toFixed(1) : "–");
  return (
    <p className="type-data flex shrink-0 gap-x-3 text-xs text-muted tabular-nums max-sm:mt-1 sm:w-36">
      {[0.5, 0.99].map((share) => (
        <span key={share} className="flex flex-1 justify-between gap-1.5 max-sm:flex-none">
          p{share * 100} <span className={times.length > 0 ? "text-ink" : ""}>{figure(share)}</span>
        </span>
      ))}
    </p>
  );
}

/** How many times each API has been timed, such as "25 requests each". */
function tally(times: Times) {
  const counts = Object.values(times).map(({ length }) => length);
  if (counts.length === 0) return "";
  const [least, most] = [Math.min(...counts), Math.max(...counts)];
  return `${least === most ? "" : `${least} to `}${most} ${most === 1 ? "request" : "requests"} each`;
}

type SpectrumProps = { times: number[]; position: (ms: number) => number; colour: string; dense: boolean };

function Spectrum({ times, position, colour, dense }: SpectrumProps) {
  return (
    <div aria-hidden className={`relative overflow-hidden rounded-[2px] bg-line/50 sm:flex-1 ${dense ? "h-3" : "h-5"}`}>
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
