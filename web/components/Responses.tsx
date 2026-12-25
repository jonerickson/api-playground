"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import RetryTimer from "@/components/RetryTimer";
import Segmented from "@/components/Segmented";
import type { Reply } from "@/lib/client";
import { agrees, answered, comparable, compareLines, limited, type Line as LineOfReply } from "@/lib/compare";
import type { Endpoint } from "@/lib/endpoints";
import { colour, type Language, type LanguageId } from "@/lib/languages";

/** Loaded when it is opened, because the highlighter and the code are only needed there. */
const Source = dynamic(() => import("@/components/Source"), {
  loading: () => <p className="mt-5 text-muted">Loading the code</p>,
});

type Props = {
  endpoint: Endpoint;
  lanes: Language[];
  replies: Partial<Record<LanguageId, Reply>>;
  common: Reply | null;
  compared: boolean;
  note?: string;
};

export default function Responses({ endpoint, lanes, replies, common, compared, note }: Props) {
  const [view, setView] = useState("body");
  const empty = lanes.every(({ id }) => !replies[id]);

  return (
    <section aria-labelledby="responses">
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <h2 id="responses" className="type-display text-2xl">
          {view === "source" ? "Source" : "Responses"}
        </h2>
        <Segmented
          label="Show"
          value={view}
          options={[
            { value: "body", label: "Body" },
            { value: "headers", label: "Headers" },
            { value: "source", label: "Source" },
          ]}
          onChange={setView}
        />
      </div>
      {view === "source" ? (
        <>
          <p className="mt-3 text-sm text-muted">
            The code that answers{" "}
            <span className="type-data text-ink">
              {endpoint.method} {endpoint.path}
            </span>{" "}
            in each API, and the helpers it relies on.
          </p>
          <Source lanes={lanes} endpoint={endpoint} />
        </>
      ) : empty ? (
        <p className="mt-4 text-muted">Send the request and each API&apos;s answer appears here, side by side.</p>
      ) : (
        <>
          <p className="mt-3 text-sm text-muted">
            {note ?? (
              <>
                Lines that differ from most answers are marked{" "}
                <span className="type-data differs px-2 py-0.5 whitespace-nowrap text-ink">like this</span>, and lines
                left out <span className="type-data missing px-2 py-0.5 whitespace-nowrap">like this</span>
              </>
            )}
          </p>
          <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,18.5rem),1fr))] gap-3">
            {lanes.map((language) => (
              <Response
                key={language.id}
                language={language}
                reply={replies[language.id]}
                common={common}
                compared={compared}
                view={view}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

type ResponseProps = {
  language: Language;
  reply?: Reply;
  common: Reply | null;
  compared: boolean;
  view: string;
};

function Response({ language: { id, name, framework }, reply, common, compared, view }: ResponseProps) {
  function comparison() {
    if (!reply) return "Waiting for its turn";
    if (!answered(reply)) return "No answer";
    if (limited(reply)) {
      return (
        <>
          Rate limited{reply.retryAt !== undefined && <>, <RetryTimer key={reply.retryAt} at={reply.retryAt} /></>}
        </>
      );
    }
    if (!compared) return `Status ${reply.status}`;
    if (!common) return `Status ${reply.status}, no two answers match`;
    return `Status ${reply.status}, ${agrees(reply, common) ? "same as most" : "differs from most"}`;
  }

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <div className="h-[3px]" style={{ background: colour(id) }} />
      <header className="type-data border-b border-line px-4 py-3">
        <h3 className="font-semibold">
          {name} <span className="text-sm font-normal text-muted">{framework}</span>
        </h3>
        <p className="mt-1 text-xs text-muted">{comparison()}</p>
      </header>
      {reply &&
        (view === "headers" ? (
          <dl className="type-data max-h-[28rem] overflow-auto px-4 py-3 text-xs leading-5" tabIndex={0}>
            {reply.headers.map(([header, value]) => (
              <div key={header} className="mb-2">
                <dt className="text-muted">{header}</dt>
                <dd className="break-all">{value}</dd>
              </div>
            ))}
          </dl>
        ) : reply.body ? (
          <pre className="type-data max-h-[28rem] overflow-auto py-3 text-[0.8125rem] leading-6" tabIndex={0}>
            <code className="block w-fit min-w-full">
              {compareLines(reply, compared && comparable(reply) ? common : null).map((line, index) => (
                <Line key={index} {...line} />
              ))}
            </code>
          </pre>
        ) : (
          <p className="px-4 py-3 text-sm text-muted">The response has no body.</p>
        ))}
    </article>
  );
}

/** A line of JSON, with its key set back so that the values stand out. */
function Line({ text, mark }: LineOfReply) {
  const [, indent, key = "", value] = text.match(/^(\s*)("(?:[^"\\]|\\.)*": )?(.*)$/) ?? [null, "", "", text];
  return (
    <span className={`block px-4 ${mark ?? ""}`}>
      {mark && <span className="sr-only">{mark === "differs" ? "Differs: " : "Missing: "}</span>}
      {indent}
      <span className="text-muted">{key}</span>
      {value}
    </span>
  );
}
