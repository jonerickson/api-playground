"use client";

import { useEffect, useState } from "react";

/** Counts down to when a rate-limited API will answer again. */
export default function RetryTimer({ at }: { at: number }) {
  const [now, setNow] = useState(() => Date.now());
  const seconds = Math.max(Math.ceil((at - now) / 1000), 0);
  const done = seconds === 0;

  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [done]);

  return done ? "ready to try again" : `try again in ${seconds} s`;
}
