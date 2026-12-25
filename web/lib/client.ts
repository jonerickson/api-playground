import type { LanguageId } from "./languages";

export type Reply = {
  status: number;
  ms: number;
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
  const text = await response.text();
  const wait = Number(response.headers.get("retry-after") ?? NaN);

  return {
    status: response.status,
    ms: Number(response.headers.get("x-upstream-ms")),
    headers: [...response.headers].filter(([name]) => name !== "x-upstream-ms"),
    body: format(text),
    retryAt: response.status === 429 && wait >= 0 ? Date.now() + wait * 1000 : undefined,
  };
}

function format(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
