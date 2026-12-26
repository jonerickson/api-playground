import type { Outcome } from "@/lib/stress";

/** A different shape for each outcome, heavier the worse it is. Its name is always written beside it. */
export default function OutcomeMark({ outcome }: { outcome: Outcome["outcome"] }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      {outcome === "coped" && <path d="M3 8.5 6.5 12 13 4.5" />}
      {outcome === "odd" && <path d="M8 2 15 14H1Z M8 6.5V10 M8 11.25V12.5" strokeWidth="1.5" />}
      {outcome === "failed" && (
        <>
          <path d="M0 0H16V16H0Z" fill="currentColor" stroke="none" />
          <path d="M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5" stroke="var(--page)" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}
