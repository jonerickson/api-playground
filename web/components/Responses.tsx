"use client";

import dynamic from "next/dynamic";
import FrameworkIcon from "@/components/FrameworkIcon";
import RetryTimer from "@/components/RetryTimer";
import Segmented from "@/components/Segmented";
import type { Reply } from "@/lib/client";
import {
  agrees,
  answered,
  comparable,
  compareLines,
  group,
  limited,
  shorten,
  type Gap as GapInReply,
  type Line as LineOfReply,
} from "@/lib/compare";
import type { Endpoint } from "@/lib/endpoints";
import { colour, type Language, type LanguageId } from "@/lib/languages";

/** Loaded when it is opened, because the highlighter and the code are only needed there. */
const Source = dynamic(() => import("@/components/Source"), {
  loading: () => <p className="mt-5 text-muted">Loading the code</p>,
});

export type View = "body" | "headers" | "source";

type Props = {
  view: View;
  onView: (view: View) => void;
  endpoint: Endpoint;
  lanes: Language[];
  replies: Partial<Record<LanguageId, Reply>>;
  common: Reply | null;
  compared: boolean;
  note?: string;
};

export default function Responses({ view, onView, endpoint, lanes, replies, common, compared, note }: Props) {
  const received = lanes.flatMap((language) => {
    const reply = replies[language.id];
    return reply ? [{ language, reply }] : [];
  });
  // Every API sends its own headers, so only bodies are worth putting together.
  const groups =
    view === "body" ? group(received) : received.map((member) => ({ key: member.language.id, members: [member] }));

  return (
    <section aria-labelledby="responses">
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <h2 id="responses" className="type-display scroll-mt-6 text-2xl">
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
          onChange={(value) => onView(value as View)}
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
      ) : received.length === 0 ? (
        <p className="mt-4 text-muted">
          Send the request and the answers appear here, with the ones that match put together.
        </p>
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
          <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,18.5rem),1fr))] items-start gap-3">
            {groups.map(({ key, members }) => (
              <Response key={key} members={members} common={common} compared={compared} view={view} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

type Member = { language: Language; reply: Reply };

type ResponseProps = {
  /** The APIs that gave this answer. */
  members: Member[];
  common: Reply | null;
  compared: boolean;
  view: View;
};

function Response({ members, common, compared, view }: ResponseProps) {
  const [{ language, reply }] = members;
  const shared = members.length > 1;
  const streamed = reply.firstLineMs !== undefined;
  const lines = () => compareLines(reply, compared && comparable(reply) ? common : null);

  function comparison() {
    if (!answered(reply)) return shared ? "Did not answer" : "No answer";
    if (limited(reply)) {
      const retryAt = Math.max(...members.map((member) => member.reply.retryAt ?? 0));
      return (
        <>
          Rate limited
          {retryAt > 0 && (
            <>
              , <RetryTimer key={retryAt} at={retryAt} />
            </>
          )}
        </>
      );
    }
    if (!compared || !common || (shared && agrees(reply, common))) return `Status ${reply.status}`;
    return `Status ${reply.status}, ${agrees(reply, common) ? "same as most" : "differs from most"}`;
  }

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex h-[3px]">
        {members.map(({ language: { id } }) => (
          <span key={id} className="flex-1" style={{ background: colour(id) }} />
        ))}
      </div>
      <header className="type-data border-b border-line px-4 py-3">
        <h3 className="flex items-center gap-2 font-semibold">
          {shared ? (
            `${members.length} APIs${comparable(reply) ? " gave this answer" : ""}`
          ) : (
            <>
              <FrameworkIcon framework={language.framework} />
              <span>
                {language.name} <span className="text-sm font-normal text-muted">{language.framework}</span>
              </span>
            </>
          )}
        </h3>
        <p className="mt-1 text-xs text-muted">{comparison()}</p>
        {streamed ? (
          <LineTimes members={members} named={shared} />
        ) : shared && (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {members.map(({ language: { id, name, framework } }) => (
              <li key={id} className="flex items-center gap-1.5 whitespace-nowrap">
                <span aria-hidden style={{ color: colour(id) }}>
                  <FrameworkIcon framework={framework} className="size-3.5" />
                </span>
                <span>
                  {name} <span className="text-muted">{framework}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </header>
      {view === "headers" ? (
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
            {(streamed ? shorten(lines()) : lines()).map((line, index) =>
              "left" in line ? <Gap key={index} {...line} /> : <Line key={index} {...line} />,
            )}
          </code>
        </pre>
      ) : (
        <p className="px-4 py-3 text-sm text-muted">The response has no body.</p>
      )}
    </article>
  );
}

/** When each API's first and last lines arrived, for an answer sent a line at a time. */
function LineTimes({ members, named }: { members: Member[]; named: boolean }) {
  return (
    <table className="mt-3 w-full text-right text-xs tabular-nums">
      <thead className="text-muted">
        <tr>
          <th scope="col" className="pb-1 text-left font-normal">
            Milliseconds until
          </th>
          <th scope="col" className="pb-1 font-normal">
            First line
          </th>
          <th scope="col" className="pb-1 font-normal">
            Last line
          </th>
        </tr>
      </thead>
      <tbody>
        {members.map(({ language: { id, name, framework }, reply }) => (
          <tr key={id}>
            <th scope="row" className="py-0.5 text-left font-normal">
              <span className={named ? "flex items-center gap-1.5" : "sr-only"}>
                <span aria-hidden style={{ color: colour(id) }}>
                  <FrameworkIcon framework={framework} className="size-3.5" />
                </span>
                <span>
                  {name} <span className="text-muted">{framework}</span>
                </span>
              </span>
            </th>
            <td>{reply.firstLineMs?.toFixed(1)}</td>
            <td>{reply.ms.toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Gap({ left, marked }: GapInReply) {
  return (
    <span className="block px-4 text-muted">
      {left.toLocaleString("en")} more {left === 1 ? "line" : "lines"}
      {marked > 0 && `, ${marked === left ? "all" : marked.toLocaleString("en")} marked`}
    </span>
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
