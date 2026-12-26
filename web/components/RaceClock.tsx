"use client";

import { useEffect, useRef } from "react";
import { elapsed, type Race } from "@/lib/race";

/** Counts up to an API's time as its light travels. It writes to the page itself, to redraw nothing else. */
export default function RaceClock({ race, ms }: { race: Race; ms: number }) {
  const text = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let request = 0;
    function tick() {
      const now = Math.min(elapsed(race, performance.now()), ms);
      if (text.current) text.current.textContent = now.toFixed(1);
      if (now < ms) request = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(request);
  }, [race, ms]);

  return <span ref={text} className="w-12 text-base font-semibold" />;
}
