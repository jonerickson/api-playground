import hljs from "highlight.js/lib/core";
import csharp from "highlight.js/lib/languages/csharp";
import elixir from "highlight.js/lib/languages/elixir";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import php from "highlight.js/lib/languages/php";
import plaintext from "highlight.js/lib/languages/plaintext";
import python from "highlight.js/lib/languages/python";
import ruby from "highlight.js/lib/languages/ruby";
import rust from "highlight.js/lib/languages/rust";
import FrameworkIcon from "@/components/FrameworkIcon";
import source from "@/data/source.json";
import type { Endpoint } from "@/lib/endpoints";
import { colour, type Language } from "@/lib/languages";
import { fileUrl } from "@/lib/repo";
import "./Source.css";

type Piece = { file: string; line: number; code: string };

const pieces: Record<string, Record<string, Piece[]>> = source;

/** By folder, which is named after the language. */
const grammars = { csharp, elixir, go, java, javascript, php, plaintext, python, ruby, rust };
for (const [name, grammar] of Object.entries(grammars)) hljs.registerLanguage(name, grammar);

/** The code as HTML. highlight.js escapes it. A language without a grammar is shown plain. */
function highlight(file: string, code: string) {
  const [folder] = file.split("/");
  return hljs.highlight(code, { language: hljs.getLanguage(folder) ? folder : "plaintext" }).value;
}

/** The code behind the chosen request, in each API. `npm run source` collects it. */
export default function Source({ lanes, endpoint }: { lanes: Language[]; endpoint: Endpoint }) {
  return (
    <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,34rem),1fr))] gap-3">
      {lanes.map(({ id, name, framework }) => {
        const shown = pieces[id]?.[endpoint.label] ?? [];
        const lines = shown.flatMap(({ code }) => code.split("\n")).filter((line) => line.trim() !== "").length;
        return (
          <article key={id} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface">
            <div className="h-[3px]" style={{ background: colour(id) }} />
            <header className="type-data flex items-baseline justify-between gap-4 border-b border-line px-4 py-3">
              <h3 className="flex items-center gap-2 font-semibold">
                <FrameworkIcon framework={framework} />
                <span>
                  {name} <span className="text-sm font-normal text-muted">{framework}</span>
                </span>
              </h3>
              <p className="shrink-0 text-xs text-muted">{lines === 1 ? "1 line" : `${lines} lines`}</p>
            </header>
            <div className="max-h-[36rem] overflow-y-auto" tabIndex={0} role="region" aria-label={`${name} ${framework} code`}>
              {shown.map(({ file, line, code }, index) => (
                <div key={`${file}:${line}`} className="border-b border-line last:border-0">
                  {file !== shown[index - 1]?.file && (
                    <a
                      href={fileUrl(file, line)}
                      target="_blank"
                      rel="noreferrer"
                      className="type-data block px-4 pt-3 text-xs break-all text-muted hover:text-ink hover:underline"
                    >
                      {file}
                    </a>
                  )}
                  <pre className="type-data overflow-x-auto px-4 py-3 text-xs leading-5">
                    <code dangerouslySetInnerHTML={{ __html: highlight(file, code) }} />
                  </pre>
                </div>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
