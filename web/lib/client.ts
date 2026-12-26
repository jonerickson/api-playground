import type { LanguageId } from "./languages";

export type Reply = {
  /** 0 when nothing came back from the API itself. */
  status: number;
  /** Until the whole answer had arrived. */
  ms: number;
  /** Until the first line arrived, for an answer sent a line at a time. */
  firstLineMs?: number;
  headers: [string, string][];
  body: string;
  /** When a rate-limited API said to come back, in milliseconds since 1970. */
  retryAt?: number;
};

const tokens = new Map<LanguageId, string>();

/** Sends one request through the uniform layer, signing in to that API first if needed. */
export async function send(
  language: LanguageId,
  method: string,
  path: string,
  { body, signedIn }: { body?: string; signedIn: boolean },
): Promise<Reply> {
  if (signedIn && !tokens.has(language)) {
    const login = await request(language, "POST", "/login", { Authorization: `Basic ${btoa("test:test")}` });
    if (login.status !== 200) return login;
    tokens.set(language, JSON.parse(login.body).data.access_token);
  }

  const reply = await request(
    language,
    method,
    path,
    {
      ...(signedIn && { Authorization: `Bearer ${tokens.get(language)}` }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body,
  );
  // An expired token is replaced on the next send.
  if (reply.status === 401) tokens.delete(language);
  return reply;
}

async function request(
  language: LanguageId,
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: string,
): Promise<Reply> {
  const response = await fetch(`/api/${language}${path === "/" ? "" : path}`, {
    method,
    headers: { Accept: "application/json", ...headers },
    body,
  });
  const headersAt = performance.now();
  const upstreamMs = Number(response.headers.get("x-upstream-ms"));
  const streamed = response.headers.get("content-type")?.startsWith("application/x-ndjson");
  const { text, firstLineAt, endedAt } = streamed
    ? await readLines(response)
    : { text: await response.text(), firstLineAt: headersAt, endedAt: headersAt };
  const wait = Number(response.headers.get("retry-after") ?? NaN);

  return {
    status: response.headers.has("x-unanswered") ? 0 : response.status,
    ms: upstreamMs + endedAt - headersAt,
    firstLineMs: streamed ? upstreamMs + firstLineAt - headersAt : undefined,
    headers: [...response.headers].filter(([name]) => name !== "x-upstream-ms"),
    body: streamed ? text : format(text),
    retryAt: response.status === 429 && wait >= 0 ? Date.now() + wait * 1000 : undefined,
  };
}

/** Reads an answer as it arrives, noting when its first line was complete and when it ended. */
async function readLines(response: Response) {
  let text = "";
  let firstLineAt: number | undefined;
  if (response.body) {
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
      text += piece.value;
      if (piece.value.includes("\n")) firstLineAt ??= performance.now();
    }
  }
  const endedAt = performance.now();
  return { text: text.trimEnd(), firstLineAt: firstLineAt ?? endedAt, endedAt };
}

function format(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
