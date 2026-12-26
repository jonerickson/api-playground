import type { ReactNode } from "react";
import { label, languages, type Language, type LanguageId } from "@/lib/languages";

type Props = { title: string; about: ReactNode; results: Record<string, unknown>; children: (measured: Language[]) => ReactNode };

/** One comparison on the Benchmarks page, of the APIs that it has results for. */
export default function Section({ title, about, results, children }: Props) {
  const has = ({ id }: { id: LanguageId }) => id in results;
  const measured = languages.filter(has);
  if (measured.length === 0) return null;
  const missing = languages.filter((language) => !has(language));

  return (
    <section className="mt-16 border-t border-line pt-8">
      <h2 className="type-display text-2xl">{title}</h2>
      <p className="mt-3 max-w-2xl text-muted">
        {about}
        {missing.length > 0 && ` Not measured yet: ${new Intl.ListFormat("en").format(missing.map(label))}.`}
      </p>
      {children(measured)}
    </section>
  );
}
