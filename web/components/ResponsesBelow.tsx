"use client";

import { useEffect, useState } from "react";

/**
 * Points to the responses while they are below the window. A narrow screen has no empty space for it,
 * so there it waits until something has been received.
 */
export default function ResponsesBelow({ received, onShow }: { received: number; onShow: () => void }) {
  const [below, setBelow] = useState(false);

  useEffect(() => {
    const heading = document.getElementById("responses");
    if (!heading) return;
    const sight = new IntersectionObserver(([entry]) => {
      setBelow(!entry.isIntersecting && entry.boundingClientRect.top > 0);
    });
    sight.observe(heading);
    return () => sight.disconnect();
  }, []);

  if (!below) return null;
  return (
    <button
      type="button"
      onClick={onShow}
      className={`type-data fixed bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-line bg-surface px-4 py-2 text-sm whitespace-nowrap hover:border-ink ${received > 0 ? "" : "text-muted max-lg:hidden"}`}
    >
      {received === 0 ? "Responses" : received === 1 ? "1 response" : `${received} responses`}
      <svg
        viewBox="0 0 10 12"
        className="nudge h-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden
      >
        <path d="M5 1V11M1 7 5 11 9 7" />
      </svg>
    </button>
  );
}
