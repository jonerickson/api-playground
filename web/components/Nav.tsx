"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { REPO } from "@/lib/repo";
import { toggleTheme } from "@/lib/theme";

const pages = [
  { href: "/", label: "Try it" },
  { href: "/benchmarks", label: "Benchmarks" },
  { href: "/stress", label: "Under stress", short: "Stress" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <header className="relative z-20 mx-auto flex max-w-[100rem] items-center gap-x-2 px-4 py-5 sm:gap-x-8 sm:px-8">
      <Link href="/" className="type-data flex items-center gap-2.5 font-semibold" aria-label="API Playground">
        <svg viewBox="0 0 20 18" className="h-4" aria-hidden>
          <path d="M10 0 20 18H0Z" fill="currentColor" />
        </svg>
        <span className="hidden sm:inline">API Playground</span>
      </Link>
      <nav className="type-data flex gap-1 text-sm">
        {pages.map(({ href, label, short }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="rounded-md px-2 py-1.5 whitespace-nowrap text-muted sm:px-3 hover:text-ink aria-[current=page]:bg-line/60 aria-[current=page]:text-ink"
          >
            {short ? (
              <>
                <span className="sm:hidden">{short}</span>
                <span className="max-sm:hidden">{label}</span>
              </>
            ) : (
              label
            )}
          </Link>
        ))}
      </nav>
      <a
        href={REPO}
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub"
        className="type-data ml-auto flex h-9 items-center gap-2 rounded-md px-2 text-sm text-muted hover:text-ink"
      >
        <svg viewBox="0 0 16 16" className="size-4.5" fill="currentColor" aria-hidden>
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
        </svg>
        <span className="hidden sm:inline">GitHub</span>
      </a>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Switch between light and dark"
        className="-ml-2 grid size-9 sm:-ml-6 place-items-center rounded-md text-muted hover:text-ink"
      >
        <svg viewBox="0 0 20 20" className="size-4.5" aria-hidden>
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor" />
        </svg>
      </button>
    </header>
  );
}
