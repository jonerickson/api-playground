type Props = { value: string; onChange: (value: string) => void; disabled: boolean };

/** The part of the path that can change. It takes any text, because asking for a bad id is worth testing too. */
export default function BookNumber({ value, onChange, disabled }: Props) {
  const number = /^\d{1,15}$/.test(value) ? Number(value) : 0;
  const step = (by: number) => onChange(String(Math.max(number + by, 1)));

  return (
    <span className="ml-0.5 flex min-w-0 items-stretch overflow-hidden rounded border border-line bg-surface focus-within:border-ink hover:border-muted focus-within:hover:border-ink">
      <input
        aria-label="Book number"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={(event) => event.target.select()}
        onKeyDown={(event) => {
          const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
          if (!by) return;
          event.preventDefault();
          step(by);
        }}
        disabled={disabled}
        autoComplete="off"
        spellCheck={false}
        // The border shows the focus.
        style={{ outline: "none", width: `calc(${Math.max(value.length, 1)}ch + 1rem)` }}
        className="min-w-0 bg-transparent px-2 py-0.5"
      />
      {/* The arrow keys do the same, so these stay out of the tab order. */}
      <span className="flex w-6 shrink-0 flex-col border-l border-line">
        {[1, -1].map((by) => (
          <button
            key={by}
            type="button"
            tabIndex={-1}
            aria-label={by > 0 ? "Next book" : "Previous book"}
            onClick={() => step(by)}
            disabled={disabled || (by < 0 && number <= 1)}
            className="grid flex-1 place-items-center text-muted enabled:hover:bg-line enabled:hover:text-ink disabled:opacity-40"
          >
            <svg viewBox="0 0 8 5" className={`w-2 ${by > 0 ? "" : "rotate-180"}`} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <path d="M1 4 4 1 7 4" />
            </svg>
          </button>
        ))}
      </span>
    </span>
  );
}
