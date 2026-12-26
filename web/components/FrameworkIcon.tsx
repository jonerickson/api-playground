import { icons } from "@/lib/icons";
import type { Language } from "@/lib/languages";

/** The framework's logo, in the colour of the text. Its name is always written beside it. */
export default function FrameworkIcon({ framework, className = "size-4" }: { framework: Language["framework"]; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={`shrink-0 ${className}`} aria-hidden>
      {icons[framework] && <path d={icons[framework]} />}
    </svg>
  );
}
