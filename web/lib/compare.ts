import type { Reply } from "./client";

export type Line = { text: string; mark?: "differs" | "missing" };
/** Lines of a long answer that are not shown. */
export type Gap = { left: number; marked: number };

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export const answered = ({ status }: Reply) => status !== 0;

export const limited = ({ status }: Reply) => status === 429;

/** Whether the reply says how the API handles the request, rather than that it is down or had too many. */
export const comparable = (reply: Reply) => answered(reply) && !limited(reply);

function parse(text: string): Json | undefined {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const isObject = (value: Json | undefined): value is { [key: string]: Json } =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The value as text, the same whatever order its keys came in. */
function canonical(value: Json): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join()}]`;
  if (!isObject(value)) return JSON.stringify(value);
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join()}}`;
}

function signature({ status, body }: Reply) {
  const value = parse(body);
  return `${status}\n${value === undefined ? body : canonical(value)}`;
}

/** The answer most APIs gave, or null when no two of them agree. */
export function consensus(replies: Reply[]): Reply | null {
  const groups = Map.groupBy(replies, signature);
  const largest = [...groups.values()].sort((a, b) => b.length - a.length)[0];
  return largest && largest.length > 1 ? largest[0] : null;
}

/** Sorts replies into those that say the same, largest group first and any without an answer last. */
export function group<T extends { reply: Reply }>(entries: T[]): { key: string; members: T[] }[] {
  const kind = (reply: Reply) => (!answered(reply) ? "none" : limited(reply) ? "limited" : signature(reply));
  const groups = [...Map.groupBy(entries, ({ reply }) => kind(reply))].map(([key, members]) => ({ key, members }));
  const last = ({ members }: { members: T[] }) => Number(!comparable(members[0].reply));
  return groups.sort((a, b) => last(a) - last(b) || b.members.length - a.members.length);
}

export const agrees = (reply: Reply, common: Reply) => signature(reply) === signature(common);

/** The reply's lines, marked where they differ from the common answer or leave out part of it. */
export function compareLines(reply: Reply, common: Reply | null): Line[] {
  const plain = reply.body.split("\n");
  if (!common || agrees(reply, common)) return plain.map((text) => ({ text }));

  if (reply.firstLineMs !== undefined && common.firstLineMs !== undefined) {
    return compareStreams(plain, common.body.split("\n"));
  }
  const value = parse(reply.body);
  const expected = parse(common.body);
  if (value === undefined || expected === undefined) return plain.map((text) => ({ text, mark: "differs" }));
  // An error is not a success with parts left out, so only like is searched for gaps.
  return write(value, expected, reply.status === common.status, "", "", "");
}

/** Matches up two answers that are sent a line at a time, so that one lost line does not shift the rest. */
function compareStreams(lines: string[], expected: string[]): Line[] {
  const sent = new Set(lines);
  const wanted = new Set(expected);
  const result: Line[] = [];
  let next = 0;
  for (const text of lines) {
    // A line that is wanted later on means that those before it were left out.
    while (wanted.has(text) && next < expected.length && !sent.has(expected[next])) {
      result.push({ text: expected[next++], mark: "missing" });
    }
    const matches = text === expected[next];
    result.push({ text, mark: matches ? undefined : "differs" });
    if (matches || wanted.has(text) || !sent.has(expected[next])) next++;
  }
  return [...result, ...expected.slice(next).map((text): Line => ({ text, mark: "missing" }))];
}

const MARKED = 12;

/** The first few lines, the last, and the first of those that are marked, with the rest counted. */
export function shorten(lines: Line[]): (Line | Gap)[] {
  const marked = lines.flatMap(({ mark }, index) => (mark ? [index] : [])).slice(0, MARKED);
  const shown = [...new Set([0, 1, 2, ...marked, lines.length - 1])]
    .filter((index) => index >= 0 && index < lines.length)
    .sort((a, b) => a - b);
  return shown.flatMap((index, n) => {
    const left = n === 0 ? [] : lines.slice(shown[n - 1] + 1, index);
    const gap: Gap = { left: left.length, marked: left.filter(({ mark }) => mark).length };
    return gap.left > 0 ? [gap, lines[index]] : [lines[index]];
  });
}

type Entry = { key: string; prefix: string; value: Json };

/** Names each part of an object or a list, so that two of them can be matched up. */
function entriesOf(value: Json, byId: boolean): Entry[] {
  if (Array.isArray(value)) {
    return value.map((item, index) => ({ key: String(byId ? idOf(item) : index), prefix: "", value: item }));
  }
  return Object.entries(value ?? {}).map(([key, item]) => ({ key, prefix: `${JSON.stringify(key)}: `, value: item }));
}

const idOf = (item: Json) => (isObject(item) && typeof item.id === "number" ? item.id : undefined);

/** Whether two lists can be matched by id, so that one lost item does not shift all those after it. */
function sameOrder(a: Json[], b: Json[]) {
  const [first, second] = [a.map(idOf), b.map(idOf)];
  const unique = (ids: (number | undefined)[]) => !ids.includes(undefined) && new Set(ids).size === ids.length;
  if (!unique(first) || !unique(second)) return false;
  return first.filter((id) => second.includes(id)).join() === second.filter((id) => first.includes(id)).join();
}

/** A value on one line. */
function brief(value: Json) {
  if (Array.isArray(value)) return "[…]";
  if (!isObject(value)) return JSON.stringify(value);
  const id = idOf(value);
  return id === undefined ? "{…}" : `{ "id": ${id}, … }`;
}

function write(value: Json, expected: Json, gaps: boolean, indent: string, prefix: string, comma: string): Line[] {
  const lists = Array.isArray(value) && Array.isArray(expected);
  if (!lists && !(isObject(value) && isObject(expected))) {
    const lines = `${prefix}${JSON.stringify(value, null, 2)}${comma}`.split("\n");
    const mark = canonical(value) === canonical(expected) ? undefined : "differs";
    return lines.map((text) => ({ text: indent + text, mark }));
  }

  const byId = lists && sameOrder(value, expected);
  const entries = entriesOf(value, byId);
  const wanted = entriesOf(expected, byId);
  const present = new Set(entries.map(({ key }) => key));
  const inner = `${indent}  `;

  // Each gap goes after whatever comes before it in the common answer.
  const after = new Map<string | null, Line[]>();
  let anchor: string | null = null;
  for (const entry of wanted) {
    if (present.has(entry.key)) anchor = entry.key;
    else if (gaps) {
      const line: Line = { text: `${inner}${entry.prefix}${brief(entry.value)}`, mark: "missing" };
      after.set(anchor, [...(after.get(anchor) ?? []), line]);
    }
  }

  const lines = [...(after.get(null) ?? [])];
  entries.forEach((entry, index) => {
    const match = wanted.find(({ key }) => key === entry.key);
    const end = index < entries.length - 1 ? "," : "";
    if (match) lines.push(...write(entry.value, match.value, gaps, inner, entry.prefix, end));
    else {
      const text = `${entry.prefix}${JSON.stringify(entry.value, null, 2)}${end}`;
      lines.push(...text.split("\n").map((line): Line => ({ text: inner + line, mark: "differs" })));
    }
    lines.push(...(after.get(entry.key) ?? []));
  });

  const [open, close] = lists ? "[]" : "{}";
  if (lines.length === 0) return [{ text: `${indent}${prefix}${open}${close}${comma}` }];
  return [{ text: `${indent}${prefix}${open}` }, ...lines, { text: `${indent}${close}${comma}` }];
}
