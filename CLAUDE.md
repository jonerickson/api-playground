# API Playground

The same small books API built in several languages and frameworks, a Next.js app (`web/`) that sends requests to all of them, and benchmarks that compare them. The point is that every API behaves identically, so differences in speed and code are the only differences.

- `openapi.yaml`: the contract. `conformance/books.test.mjs`: the contract as tests.
- `{language}/{framework}/`, such as `go/gin/`: one API each, with its own `Dockerfile`. Its id is `{language}-{framework}`, such as `go-gin`.
- `web/`: the playground and the Benchmarks page. `/api/{id}/...` forwards to that API.
- `bench/`: the benchmark runner (`run.mjs`) and the k6 script (`scenario.js`).

## Commands

- Start everything: `docker compose up -d --build --wait` (one API: add its id)
- Test an API: `BASE_URL=http://localhost:3001 node --test conformance/books.test.mjs`
- Check the web app: `cd web && npm run build && npm run check`
- Benchmark: `./bench/run.sh` (about 40 minutes; leave the machine idle)

## Adding a service

Its folder is `{language}/{framework}/` and its id is `{language}-{framework}`, in lower case. The id names the Compose service, the URL segment and the benchmark results. In environment variables it is in capitals with underscores (`GO_GIN_PORT`). Take the next free port after the highest in `web/lib/languages.ts`.

### 1. Build the API in `{language}/{framework}/`

- [ ] Every endpoint in `openapi.yaml`, with the same envelope, status codes and messages, word for word.
- [ ] Tokens are stateless HS256 JWTs signed with `JWT_SECRET`, lasting an hour. Accept only HS256. No database lookup to check one.
- [ ] The rate limiter counts in memory, by client address, over a minute. It ignores `X-Forwarded-For` and sends `X-RateLimit-Limit`, and `Retry-After` on a 429.
- [ ] Creates its own SQLite database and table on start, with `AUTOINCREMENT` so ids are never reused.
- [ ] Every connection sets `journal_mode = WAL`, `synchronous = NORMAL` and `busy_timeout = 5000`.
- [ ] Reads `JWT_SECRET`, `RATE_LIMIT` and `ACCESS_LOG` (`off` silences request logs) from the environment.
- [ ] Uses the framework's usual libraries and idioms. Do not tune one API in ways the others are not.
- [ ] Creates tables with only `id`, `title` and `author`, so that every API writes the same amount.
- [ ] The container does not run as root.
- [ ] Unexpected errors are logged and answered with a plain 500. Never send the exception's text.
- [ ] Answers to its Compose service name, `localhost` and `127.0.0.1`. Some frameworks reject other hosts in production (Laravel for Go and Rust do).
- [ ] Read the docs for the exact version you install rather than relying on memory. Laravel for Go and Rust ship theirs with the source.
- [ ] `Dockerfile` runs a production server, not a development one, and listens on `0.0.0.0`. The image needs `wget` or `curl` for its health check.
- [ ] `.dockerignore` and `.gitignore` cover dependencies, build output, `.env` and `*.sqlite*`. Commit the lockfile.

### 2. Register it

- [ ] `compose.yaml`: a service using `<<: *api`, the shared environment, a `127.0.0.1:${{LANGUAGE}_{FRAMEWORK}_PORT:-300x}` port and the health check. Also `API_{LANGUAGE}_{FRAMEWORK}_URL` under `web`.
- [ ] `web/lib/languages.ts`: id, name, framework and port. Keep frameworks in one language together.
- [ ] `web/lib/icons.ts`: for a new framework, its logo's path from simpleicons.org, or `null` if it has none.
- [ ] `web/scripts/source.mjs`: the code to show for each request, then `cd web && npm run source`. A new language also needs its highlight.js grammar in `web/components/Source.tsx`.
- [ ] `web/app/globals.css`: for a new language, a `--lang-{language}` colour for light and dark. Frameworks share their language's colour. Keep existing colours as they are, and check the new one is distinguishable from its neighbours for colour-blind readers. Nine languages is about as many as colour can tell apart, so prefer another framework in a language that is already here.
- [ ] `bench/run.mjs`: an entry in `apis` with a spare host port, the container port and a command that prints the version.
- [ ] `.github/workflows/ci.yml`: a line in the conformance matrix.
- [ ] `openapi.yaml`: its address under `servers`.
- [ ] `README.md`: a row in the table.

### 3. Prove it

- [ ] The conformance tests pass, unchanged, both as normal and with the API started with `RATE_LIMIT=1000000000`, which makes them send 300 writes at once. If they miss a difference you notice, add a test and run it against every API.
- [ ] In the playground, send each request to all the APIs. Only `/` and the wording of validation `details` should differ.
- [ ] Run the benchmarks for every API, not just the new one, and commit `web/data/benchmarks.json`. Until then, the Benchmarks page lists the new API as not measured yet.
- [ ] The API has reached full speed by the end of the warm-up. If later runs are much faster than the first, lengthen `FIRST_WARM_UP_SECONDS`.
- [ ] Errors are 0% and CPU is near 100%. If CPU is low, something other than the API set the pace: find out what before trusting the result.

## Changing the contract

Change `openapi.yaml`, the conformance tests and every API together, then rerun the tests against all of them.

## Good to know

- `overrides` in `javascript/express/package.json` replaces two vulnerable packages that Prisma 6 asks for. Prisma 7 has them too, and Prisma 8's SQLite support is only a preview.
- Before testing, check that `docker ps` shows this project's containers on the ports. Another container on 3001 would answer in its place.
- The last conformance test uses up the minute's requests, so that API answers 429 for up to a minute. That is not a bug.
- Rebuilding a container empties its database.
- Never benchmark through `web/`: the extra hop would be measured too.
- Do not edit `web/data/benchmarks.json` by hand.
- After changing an API's code, run `cd web && npm run source` and commit `web/data/source.json`. `npm run check` fails until you do.
