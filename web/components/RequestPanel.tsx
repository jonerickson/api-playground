"use client";

import { useState } from "react";
import type { Reply } from "@/lib/client";
import { answered } from "@/lib/compare";
import { tooMany, type Endpoint } from "@/lib/endpoints";
import { colour, label, languages, type Language, type LanguageId } from "@/lib/languages";

type Props = {
  endpoint: Endpoint;
  path: string;
  body: string;
  onBody: (body: string) => void;
  signedIn: boolean;
  /** The API that a copied command calls. */
  target: Language;
  replies: Partial<Record<LanguageId, Reply>>;
  sending: boolean;
};

const quote = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

/** The request as it goes out, beside the answers the contract allows. */
export default function RequestPanel({ endpoint, path, body, onBody, signedIn, target, replies, sending }: Props) {
  const headers: [string, string][] = [["Accept", "application/json"]];
  if (signedIn) headers.push(["Authorization", "Bearer <token>"]);
  if (endpoint.body) headers.push(["Content-Type", "application/json"]);

  function curl() {
    const origin = `http://localhost:${target.port}`;
    const token = `$(curl -s -X POST -u test:test ${origin}/login | jq -r .data.access_token)`;
    return [
      `curl -X ${endpoint.method} ${quote(origin + path)}`,
      ...headers.map(([name, value]) => `-H "${name}: ${value.replace("<token>", token)}"`),
      ...(endpoint.body ? [`-d ${quote(body)}`] : []),
    ].join(" \\\n  ");
  }

  return (
    // The least height leaves room for a body, so that nothing above moves when there is one.
    // A narrow screen keeps only what can be edited, so that the detectors stay close to the button.
    <div className={`@container lg:min-h-60 short:min-h-52 ${endpoint.body ? "" : "max-lg:hidden"}`}>
      <div className="grid rounded-lg border border-line bg-surface @md:grid-cols-2">
        <section aria-labelledby="sent" className="flex min-w-0 flex-col p-4 short:p-3">
          <div className="flex min-h-6 items-center justify-between gap-2">
            <h2 id="sent" className="type-data text-sm font-semibold">
              Request
            </h2>
            <Copy key={`${target.id} ${path} ${body} ${signedIn}`} text={curl} name={label(target)} />
          </div>
          <dl className="type-data mt-3 text-xs leading-5 short:mt-1.5 short:leading-4">
            {headers.map(([name, value]) => (
              <div key={name}>
                <dt className="inline text-muted">{name}:</dt> <dd className="inline">{value}</dd>
              </div>
            ))}
          </dl>
          {endpoint.body ? (
            <textarea
              aria-label="Body"
              value={body}
              onChange={(event) => onBody(event.target.value)}
              disabled={sending}
              rows={4}
              spellCheck={false}
              className="type-data mt-3 w-full flex-1 resize-none rounded border border-line bg-page px-3 py-2 text-[0.8125rem] leading-5 short:mt-2 short:py-1.5 short:text-xs"
            />
          ) : (
            <p className="mt-3 text-xs text-muted">No body.</p>
          )}
        </section>
        <Answers endpoint={endpoint} replies={replies} />
      </div>
    </div>
  );
}

function Copy({ text, name }: { text: () => string; name: string }) {
  const [state, setState] = useState("Copy as curl");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setState("Copied");
    } catch {
      setState("Copying is blocked");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={`A command that calls ${name}`}
      className="type-data -mr-1.5 rounded px-1.5 py-1 text-xs whitespace-nowrap text-muted hover:text-ink"
    >
      <span aria-live="polite">{state}</span>
    </button>
  );
}

/** Every answer the contract allows, with a dot for each API that gave it. */
function Answers({ endpoint, replies }: Pick<Props, "endpoint" | "replies">) {
  const expected = [...endpoint.answers, tooMany];
  const given = Map.groupBy(
    languages.filter(({ id }) => replies[id] && answered(replies[id])),
    ({ id }) => replies[id]?.status ?? 0,
  );
  const surprises = [...given.keys()]
    .filter((status) => !expected.some((answer) => answer.status === status))
    .map((status) => ({ status, when: "Not in the contract" }));

  return (
    <section
      aria-labelledby="answers"
      className="min-w-0 border-l border-line p-4 short:p-3 max-lg:hidden @max-md:hidden"
    >
      <h2 id="answers" className="type-data flex min-h-6 items-center text-sm font-semibold">
        Possible answers
      </h2>
      <ul className="mt-2 short:mt-1">
        {[...surprises, ...expected].map(({ status, when }) => {
          const from = given.get(status) ?? [];
          return (
            <li
              key={status}
              className={`-mx-2 flex min-h-7 items-center gap-3 rounded px-2 py-1 text-xs short:min-h-6 short:py-0.5 ${from.length ? "bg-line/60" : "text-muted"}`}
            >
              <span className="type-data text-[0.8125rem] font-semibold tabular-nums">{status}</span>
              <span className="min-w-0 flex-1">{when}</span>
              {from.length > 0 && (
                <span className="flex max-w-[4.25rem] shrink-0 flex-wrap justify-end gap-1">
                  <span className="sr-only">from {from.map(label).join(", ")}</span>
                  {from.map((language) => (
                    <span
                      key={language.id}
                      aria-hidden
                      title={label(language)}
                      className="size-2 rounded-full"
                      style={{ background: colour(language.id) }}
                    />
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
