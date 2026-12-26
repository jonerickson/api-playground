import FrameworkIcon from "@/components/FrameworkIcon";
import type { Language } from "@/lib/languages";

export default function ApiName({ api: { name, framework } }: { api: Language }) {
  return (
    <span className="type-data flex items-center gap-2 text-sm leading-tight">
      <FrameworkIcon framework={framework} />
      <span>
        <span className="font-semibold">{name}</span> <span className="block text-xs text-muted">{framework}</span>
      </span>
    </span>
  );
}
