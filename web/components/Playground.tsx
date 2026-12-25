"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import Detectors from "@/components/Detectors";
import Prism from "@/components/Prism";
import RequestPanel from "@/components/RequestPanel";
import Responses from "@/components/Responses";
import Segmented from "@/components/Segmented";
import Toggle from "@/components/Toggle";
import { send, type Reply } from "@/lib/client";
import { agrees, answered, comparable, consensus, limited } from "@/lib/compare";
import { endpoints, type Endpoint } from "@/lib/endpoints";
import { colour, label, languages, type LanguageId } from "@/lib/languages";
import { rank } from "@/lib/order";
import type { Beam } from "@/lib/prism";
import { percentile } from "@/lib/scale";

const pretty = (endpoint: Endpoint) => (endpoint.body ? JSON.stringify(endpoint.body, null, 2) : "");
const everyId = languages.map(({ id }) => id);
const list = new Intl.ListFormat("en");
/** Even the most, for one press, stays well inside the 100 requests a minute that each API allows. */
const REPEATS = [1, 10, 25];

/** Every time each API has taken since the page loaded, for one kind of request. */
export type Times = Partial<Record<LanguageId, number[]>>;

type Replies = Partial<Record<LanguageId, Reply>>;
/** The API being asked, or all of them while a request is repeated. */
type Waiting = LanguageId | "all" | null;

/** The answer most of the chosen APIs gave, and how each one's beam should look beside it. */
function compare(chosen: LanguageId[], replies: Replies, waiting: Waiting, order: LanguageId[]) {
  const common = consensus(chosen.flatMap((id) => replies[id] ?? []).filter(comparable));
  const beams = languages.map(({ id }): Beam => {
    const reply = replies[id];
    let state: Beam["state"] = "arrived";
    if (!chosen.includes(id)) state = "off";
    else if (waiting === id) state = "waiting";
    else if (reply && !answered(reply)) state = "failed";
    else if (reply && limited(reply)) state = "limited";
    else if (waiting === "all") state = "waiting";
    else if (!reply) state = "idle";
    else if (!waiting && common && !agrees(reply, common)) state = "different";
    return { id, colour: colour(id), state, place: order.indexOf(id) };
  });
  return { beams, common };
}

export default function Playground() {
  const [endpoint, setEndpoint] = useState(endpoints[0]);
  const [bookId, setBookId] = useState("1");
  const [body, setBody] = useState("");
  const [signedIn, setSignedIn] = useState(true);
  const [chosen, setChosen] = useState<LanguageId[]>(everyId);
  const [byTime, setByTime] = useState(false);
  const [ranking, setRanking] = useState<LanguageId[]>(everyId);
  const [replies, setReplies] = useState<Replies>({});
  const [times, setTimes] = useState<Record<string, Times>>({});
  const [waiting, setWaiting] = useState<Waiting>(null);
  const [repeat, setRepeat] = useState(REPEATS[0]);
  const [round, setRound] = useState(1);
  const stage = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const sending = waiting !== null;
  // Only reading is repeated: 25 copies of a new book would help nobody.
  const rounds = endpoint.method === "GET" ? repeat : 1;
  const lanes = languages.filter(({ id }) => chosen.includes(id));
  const received = lanes.flatMap(({ id }) => replies[id] ?? []);
  const order = byTime ? ranking : everyId;
  const [before, after] = endpoint.path.split("{id}");
  const path = endpoint.path.replace("{id}", encodeURIComponent(bookId || "1"));

  const { beams, common } = useMemo(
    () => compare(chosen, replies, waiting, order),
    [chosen, replies, waiting, order],
  );

  function choose(chosenLabel: string) {
    const next = endpoints.find((option) => option.label === chosenLabel) ?? endpoints[0];
    setEndpoint(next);
    setBody(pretty(next));
    setReplies({});
    setRanking(everyId);
  }

  function toggle(id: LanguageId) {
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || lanes.length === 0) return;
    const ask = (id: LanguageId) =>
      send(id, endpoint.method, path, { body: endpoint.body ? body : undefined, signedIn }).catch(
        (): Reply => ({ status: 0, ms: 0, headers: [], body: "The playground server did not answer." }),
      );

    setReplies({});
    if (rounds > 1) setWaiting("all");
    let asked = lanes;
    // The race is over this press alone: by the only time, or by the median of repeats.
    const run: Times = {};
    const place = (id: LanguageId, reply: Reply) => {
      if (comparable(reply)) run[id] = [...(run[id] ?? []), reply.ms];
    };
    const record = (latest: Replies) => {
      setReplies((current) => ({ ...current, ...latest }));
      setTimes((current) => {
        const all = { ...current[endpoint.label] };
        for (const { id } of lanes) {
          const reply = latest[id];
          // Turning a request away is quicker than answering it, so it would flatter the times.
          if (reply && comparable(reply)) all[id] = [...(all[id] ?? []), reply.ms];
        }
        return { ...current, [endpoint.label]: all };
      });
      const results = Object.fromEntries(Object.entries(run).map(([id, all]) => [id, percentile(all, 0.5)]));
      setRanking((current) => rank(current, results));
    };
    for (let next = 1; next <= rounds && asked.length > 0; next++) {
      setRound(next);
      const latest: Replies = {};
      // One after another, so they do not slow each other down.
      for (const { id } of asked) {
        if (rounds === 1) setWaiting(id);
        const reply = await ask(id);
        latest[id] = reply;
        place(id, reply);
        if (rounds === 1) {
          record({ [id]: reply });
        }
      }
      // Repeats are shown a round at a time, because redrawing for every answer would slow the page.
      if (rounds > 1) record(latest);
      // An API that is down or has had enough is left alone for the rest.
      asked = asked.filter(({ id }) => latest[id] && comparable(latest[id]));
    }
    setWaiting(null);
  }

  function verdict() {
    const named = (matches: (reply: Reply) => boolean) =>
      list.format(lanes.filter(({ id }) => replies[id] && matches(replies[id])).map(label));

    if (waiting === "all") return `Sending ${rounds} times to each`;
    if (waiting) return `Waiting for ${lanes.filter(({ id }) => id === waiting).map(label)}`;
    if (lanes.length === 0) return "Turn on an API to send to it";
    if (received.length === 0) return "Ready to send";
    const replied = received.filter(comparable).length;
    const silent = named((reply) => !answered(reply));
    const turnedAway = named(limited);
    const different = common && named((reply) => comparable(reply) && !agrees(reply, common));

    const findings = [];
    if (silent) findings.push(`No answer from ${silent}`);
    if (turnedAway) findings.push(`Rate limited: ${turnedAway}`);
    if (different) findings.push(`Different answer from ${different}`);
    else if (common) findings.push(`${silent || turnedAway ? "The other" : "All"} ${replied} answers match`);
    else if (replied > 1) findings.push("No two answers match");
    else if (replied === 1) findings.push(`${named(comparable)} answered`);
    return findings.join(". ");
  }

  return (
    <>
      <section ref={stage} aria-label="Request" className="relative">
        {/* The light runs the full width of the window, past the edges of the layout. */}
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 [mask-image:linear-gradient(transparent,#000_4rem,#000_calc(100%-4rem),transparent)]">
          <Prism stage={stage} beams={beams} sending={sending} />
        </div>

        <div className="relative grid items-center gap-y-0 pt-8 pb-10 lg:min-h-[44rem] lg:grid-cols-[minmax(0,1fr)_minmax(13rem,0.62fr)_minmax(23rem,0.85fr)] lg:pt-20 lg:pb-8">
          <form
            ref={form}
            onSubmit={submit}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                form.current?.requestSubmit();
              }
            }}
            className="flex min-w-0 flex-col gap-6 lg:self-stretch"
          >
            <div>
              <h1 className="type-display text-[clamp(1.75rem,3.3vw,3.4rem)]">
                One request,
                <br />
                every language
              </h1>
              <p className="mt-4 max-w-md text-muted">
                The same books API in {list.format([...new Set(languages.map(({ name }) => name))])}. Send one request
                through all of them and see where the answers differ.
              </p>
            </div>

            <Segmented
              label="Request"
              value={endpoint.label}
              options={endpoints.map(({ label }) => ({ value: label, label }))}
              onChange={choose}
              disabled={sending}
            />

            <div
              data-beam-source
              className="type-data flex items-center gap-3 rounded-md border border-ink bg-page py-1.5 pr-1.5 pl-4 text-base sm:text-lg"
            >
              <span className="font-bold">{endpoint.method}</span>
              <span className="flex min-w-0 flex-1 items-center overflow-hidden">
                {before}
                {after !== undefined && (
                  <input
                    aria-label="Book number"
                    value={bookId}
                    onChange={(event) => setBookId(event.target.value)}
                    disabled={sending}
                    size={Math.max(bookId.length, 2)}
                    className="min-w-0 rounded-sm border-b-2 border-ink bg-line/60 px-1.5 py-0.5 -outline-offset-2"
                  />
                )}
              </span>
              <button
                disabled={sending || lanes.length === 0}
                aria-keyshortcuts="Meta+Enter Control+Enter"
                title="⌘ Enter or Ctrl Enter"
                className="shrink-0 rounded bg-ink px-4 py-2.5 text-sm font-semibold text-page hover:opacity-85 active:translate-y-px disabled:opacity-50"
              >
                {sending ? (rounds > 1 ? `Sending ${round} of ${rounds}` : "Sending") : lanes.length === 1 ? `Send to ${label(lanes[0])}` : `Send to ${lanes.length} APIs`}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Toggle id="signed-in" checked={signedIn} onChange={setSignedIn} disabled={sending} />
                <label htmlFor="signed-in" className="cursor-pointer">
                  Sign in first
                </label>
              </div>
              {endpoint.method === "GET" ? (
                <div className="flex items-center gap-3">
                  <span aria-hidden>Times to send</span>
                  <Segmented
                    label="Times to send"
                    value={String(repeat)}
                    options={REPEATS.map((count) => ({ value: String(count), label: String(count) }))}
                    onChange={(value) => setRepeat(Number(value))}
                    disabled={sending}
                  />
                </div>
              ) : (
                <p className="flex min-h-[2.125rem] items-center text-muted">Changes data, so it is sent once</p>
              )}
            </div>

            <RequestPanel
              endpoint={endpoint}
              path={path}
              body={body}
              onBody={setBody}
              signedIn={signedIn}
              target={lanes[0] ?? languages[0]}
              replies={replies}
              sending={sending}
            />
          </form>

          {/* On a narrow screen the prism stands to the left of the detectors instead of between the columns. */}
          <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center pt-14 lg:contents">
            <div data-prism className="h-24 lg:h-56" />
            <Detectors
              beams={beams}
              order={order}
              byTime={byTime}
              onByTime={setByTime}
              replies={replies}
              times={times[endpoint.label] ?? {}}
              verdict={verdict()}
              sending={sending}
              onToggle={toggle}
            />
          </div>
        </div>
      </section>

      <Responses
        endpoint={endpoint}
        lanes={lanes}
        replies={replies}
        common={common}
        compared={!sending && received.filter(comparable).length > 1}
        note={
          endpoint.path === "/" ? "Each API describes itself here, so these answers are meant to differ." : undefined
        }
      />
      <p className="mt-6 max-w-2xl text-sm text-muted">
        Half of requests were as quick as p50 or quicker, and 99% as quick as p99. Until an API has answered 100, p99 is
        its slowest. Each kind of request is counted separately, and refreshing the page starts again. See{" "}
        <Link href="/benchmarks" className="text-ink underline underline-offset-4">
          Benchmarks
        </Link>{" "}
        for measurements worth comparing.
      </p>
    </>
  );
}
