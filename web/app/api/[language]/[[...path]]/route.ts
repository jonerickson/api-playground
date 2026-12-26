import { languages } from "@/lib/languages";

const FORWARDED = ["accept", "authorization", "content-type"];
// These describe the API's own connection, not the one to the browser.
const DROPPED = [
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "strict-transport-security",
  "transfer-encoding",
];

/** The uniform layer: /api/{language}/... is the same request made to that language's API. */
async function forward(request: Request, { params }: RouteContext<"/api/[language]/[[...path]]">) {
  const { language: id, path = [] } = await params;
  const language = languages.find((language) => language.id === id);
  if (!language) {
    return Response.json({ status: "error", message: `There is no ${id} API.` }, { status: 404 });
  }

  const origin = process.env[`API_${id.toUpperCase().replaceAll("-", "_")}_URL`] ?? `http://localhost:${language.port}`;
  const headers = new Headers();
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const body = await request.arrayBuffer();

  const started = performance.now();
  try {
    const upstream = await fetch(`${origin}/${path.map(encodeURIComponent).join("/")}`, {
      method: request.method,
      headers,
      body: body.byteLength > 0 ? body : undefined,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    // A stream is passed on as it arrives, so its time is when it began. The browser adds the rest.
    const streamed = upstream.headers.get("content-type")?.startsWith("application/x-ndjson");
    const content = streamed ? upstream.body : await upstream.arrayBuffer();
    const elapsed = performance.now() - started;

    const replyHeaders = new Headers(upstream.headers);
    DROPPED.forEach((name) => replyHeaders.delete(name));
    replyHeaders.set("x-upstream-ms", elapsed.toFixed(2));
    return new Response(upstream.status === 204 ? null : content, { status: upstream.status, headers: replyHeaders });
  } catch {
    return Response.json(
      { status: "error", message: `The ${language.name} API did not answer. Start it with: docker compose up -d ${id}` },
      // An API can say 502 itself, when the service behind it is down, so this one is marked.
      { status: 502, headers: { "x-upstream-ms": (performance.now() - started).toFixed(2), "x-unanswered": "true" } },
    );
  }
}

export {
  forward as GET,
  forward as HEAD,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
  forward as OPTIONS,
};
