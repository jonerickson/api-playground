"use client";

import FrameworkIcon from "@/components/FrameworkIcon";
import { useEffect, useRef, useState } from "react";
import { colour, type Language, type LanguageId } from "@/lib/languages";
import { useReducedMotion } from "@/lib/motion";
import { onThemeChange, resolveColour } from "@/lib/theme";

/** How fast dots cross the lane, in pixels a second. Every lane is the same, so only density differs. */
const SPEED = 260;
/** The most dots a lane lets through each second. */
const BUSIEST = 160;

type Props = { measured: Language[]; rates: Record<string, number>; format: (value: number) => string };

const scatter = (n: number) => {
  const value = Math.sin(n * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

/** The smallest of 1, 2, 5, 10, 20... requests a dot that keeps the busiest lane readable. */
function requestsPerDot(largest: number) {
  const least = Math.max(largest / BUSIEST, 1);
  const power = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 5, 10].map((step) => step * power).find((size) => size >= least) ?? least;
}

/** Requests as particles, passing at the rate each API answered them. */
export default function Stream({ measured, rates, format }: Props) {
  const lanes = useRef<HTMLUListElement>(null);
  const flow = useRef(new Map<LanguageId, { rate: number; phase: number }>());
  const still = useReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? !still;
  const perDot = requestsPerDot(Math.max(...measured.map(({ id }) => rates[id])));

  useEffect(() => {
    const root = lanes.current;
    if (!root) return;
    const state = flow.current;
    const canvases = [...root.querySelectorAll("canvas")];
    let colours: string[] = [];
    let request = 0;
    let previous = performance.now();
    let visible = true;

    function draw(now: number) {
      request = 0;
      const step = Math.min(Math.max(now - previous, 0), 50) / 1000;
      previous = now;

      measured.forEach(({ id }, index) => {
        const canvas = canvases[index];
        const context = canvas?.getContext("2d");
        if (!context) return;
        const goal = rates[id] / perDot;
        const lane = state.get(id) ?? { rate: goal, phase: 5000 };
        // Lanes glide to the next workload's rate instead of jumping.
        lane.rate = playing ? lane.rate * (goal / lane.rate) ** (1 - Math.exp(-step * 5)) : goal;
        if (playing) lane.phase += lane.rate * step;
        state.set(id, lane);

        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const { clientWidth: width, clientHeight: height } = canvas;
        if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
          canvas.width = Math.round(width * ratio);
          canvas.height = Math.round(height * ratio);
        }
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, width, height);
        context.fillStyle = colours[index];
        const oldest = Math.floor(lane.phase - (width / SPEED) * lane.rate) - 1;
        for (let n = Math.floor(lane.phase); n >= oldest; n--) {
          const x = ((lane.phase - n - scatter(n + 0.5) * 0.8) / lane.rate) * SPEED;
          const y = 5 + scatter(n) * (height - 10);
          context.globalAlpha = 0.22;
          context.fillRect(x - 15, y - 0.75, 14, 1.5);
          context.globalAlpha = 1;
          context.beginPath();
          context.arc(x, y, 2, 0, Math.PI * 2);
          context.fill();
        }
      });
      if (playing && visible) request = requestAnimationFrame(draw);
    }

    function wake() {
      if (request) return;
      previous = performance.now();
      request = requestAnimationFrame(draw);
    }

    function paint() {
      colours = measured.map(
        ({ id }) =>
          `rgb(${resolveColour(colour(id), document.body)
            .map((channel) => Math.round(channel * 255))
            .join(" ")})`,
      );
      wake();
    }

    paint();
    const stopWatchingTheme = onThemeChange(paint);
    const resize = new ResizeObserver(wake);
    resize.observe(root);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    sight.observe(root);
    return () => {
      cancelAnimationFrame(request);
      stopWatchingTheme();
      resize.disconnect();
      sight.disconnect();
    };
  }, [measured, rates, perDot, playing]);

  return (
    <figure>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <figcaption>
          <h2 className="type-display text-xl">Requests answered each second</h2>
          <p className="mt-1.5 text-sm text-muted">
            In real time. Each dot is {perDot === 1 ? "1 request" : `${format(perDot)} requests`}.
          </p>
        </figcaption>
        <button
          type="button"
          onClick={() => setChoice(!playing)}
          className="type-data rounded-md border border-line bg-surface px-3 py-1.5 text-sm hover:border-muted"
        >
          {playing ? "Pause" : "Play"}
        </button>
      </div>
      <ul
        ref={lanes}
        className="relative left-1/2 mt-5 w-screen -translate-x-1/2 border-y border-line bg-surface"
      >
        {measured.map(({ id, name, framework }) => (
          <li key={id} className="border-b border-line last:border-0">
            <div className="mx-auto grid max-w-[100rem] grid-cols-[1fr_auto] items-center gap-x-6 px-4 py-3 sm:px-8 md:grid-cols-[13rem_minmax(0,1fr)_minmax(11rem,auto)] md:py-0">
              <p className="type-data flex items-center gap-2.5">
                <FrameworkIcon framework={framework} className="size-4.5" />
                <span>
                  <span className="font-semibold">{name}</span> <span className="text-sm text-muted">{framework}</span>
                </span>
              </p>
              <canvas
                aria-hidden
                className="order-last col-span-2 mt-2 h-12 w-full border-l-2 md:order-none md:col-span-1 md:mt-0 md:h-20"
                style={{ borderColor: colour(id) }}
              />
              <p className="type-display text-right text-2xl md:text-4xl">{format(rates[id])}</p>
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}
