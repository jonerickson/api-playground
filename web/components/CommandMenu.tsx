"use client";

import { Dialog } from "radix-ui";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export type Command = { label: string; hint?: string; run: () => void };

type Props = { open: boolean; onOpen: (open: boolean) => void; commands: Command[] };

const never = () => () => {};
/** The name of the key that shortcuts are held with. */
const useModifier = () =>
  useSyncExternalStore(
    never,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl "),
    () => "⌘",
  );

export default function CommandMenu({ open, onOpen, commands }: Props) {
  const modifier = useModifier();
  return (
    <Dialog.Root open={open} onOpenChange={onOpen}>
      <Dialog.Trigger className="mt-3 flex items-center gap-2 text-sm text-muted hover:text-ink max-lg:hidden">
        <kbd className="type-data rounded border border-line bg-surface px-1.5 py-0.5 text-xs text-ink">{modifier}K</kbd>
        Find a command
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-page/70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[14vh] left-1/2 z-50 w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-lg border border-muted bg-surface shadow-2xl"
        >
          <Dialog.Title className="sr-only">Commands</Dialog.Title>
          <Search commands={commands} onDone={() => onOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Search({ commands, onDone }: { commands: Command[]; onDone: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const chosen = useRef<HTMLLIElement>(null);
  const words = query.toLowerCase().split(/\s+/);
  const found = commands.filter(({ label, hint }) => words.every((word) => `${label} ${hint}`.toLowerCase().includes(word)));

  useEffect(() => {
    chosen.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function run(command?: Command) {
    if (!command) return;
    onDone();
    command.run();
  }

  return (
    <>
      <input
        role="combobox"
        aria-expanded
        aria-controls="commands"
        aria-activedescendant={found.length > 0 ? `command-${active}` : undefined}
        aria-label="Find a command"
        placeholder="Find a command"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={(event) => {
          const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
          if (step && found.length > 0) {
            event.preventDefault();
            setActive((active + step + found.length) % found.length);
          } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            run(found[active]);
          }
        }}
        // The caret shows the focus, which never leaves this field while the menu is open.
        style={{ outline: "none" }}
        className="type-data w-full border-b border-line bg-transparent px-5 py-4 text-lg placeholder:text-muted"
      />
      <ul id="commands" role="listbox" aria-label="Commands" className="type-data max-h-[22rem] overflow-y-auto p-2 text-sm">
        {found.map((command, index) => (
          <li
            key={command.label}
            id={`command-${index}`}
            ref={index === active ? chosen : undefined}
            role="option"
            aria-selected={index === active}
            onPointerMove={() => setActive(index)}
            onClick={() => run(command)}
            className="flex cursor-pointer justify-between gap-4 rounded px-3 py-2.5 aria-selected:bg-ink aria-selected:text-page"
          >
            {command.label}
            <span className={index === active ? "" : "text-muted"}>{command.hint}</span>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="px-5 pb-5 text-sm text-muted">No command matches. Try “send” or “source”.</p>}
    </>
  );
}
