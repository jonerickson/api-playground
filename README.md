<div align="center">

# API Playground

**One request, every language.**

The same small books API, built thirteen times in nine languages.<br>
Send one request through all of them, see where the answers differ, and measure them fairly.

<p>
  <img alt="Go" src="https://img.shields.io/badge/Go-00ADD8?style=for-the-badge&logo=go&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black">
  <img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white">
  <img alt="PHP" src="https://img.shields.io/badge/PHP-777BB4?style=for-the-badge&logo=php&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-B7410E?style=for-the-badge&logo=rust&logoColor=white">
  <img alt="Java" src="https://img.shields.io/badge/Java-437291?style=for-the-badge&logo=openjdk&logoColor=white">
  <img alt="C#" src="https://img.shields.io/badge/C%23-512BD4?style=for-the-badge&logo=dotnet&logoColor=white">
  <img alt="Ruby" src="https://img.shields.io/badge/Ruby-CC342D?style=for-the-badge&logo=ruby&logoColor=white">
  <img alt="Elixir" src="https://img.shields.io/badge/Elixir-4B275F?style=for-the-badge&logo=elixir&logoColor=white">
</p>

[![CI](https://github.com/jonerickson/api-playground/actions/workflows/ci.yml/badge.svg)](https://github.com/jonerickson/api-playground/actions/workflows/ci.yml)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/playground-dark.webp">
  <img alt="The playground: one GET /me request enters a prism and splits into thirteen coloured beams, one for each API, with the time each took to answer" src="docs/playground-light.webp">
</picture>

</div>

## What you can do

- **Compare answers.** Pick a request, send it to all thirteen, and any answer that differs is highlighted.
- **Feel the speed.** Send it 25 times and watch each API's p50 and p99 build up, then replay the race in slow motion.
- **Read the code.** See the handler behind each answer, side by side.
- **Benchmark them.** Load-test every API under the same conditions with one command.
- **Put them under stress.** Send broken, huge and stalled requests, stop them mid-request, and see which cope.

<img alt="The Source tab: the code that reads a book in each API, side by side" src="docs/source-dark.webp">

## The APIs

| Language | Framework | Database library | Address |
| --- | --- | --- | --- |
| **Go** | [Gin](go/gin) | GORM | <http://localhost:3001> |
| **Go** | [Laravel](go/laravel) | Laravel | <http://localhost:3005> |
| **JavaScript** | [Express](javascript/express) | Prisma | <http://localhost:3002> |
| **JavaScript** | [Hono](javascript/hono), on Bun | Drizzle | <http://localhost:3012> |
| **Python** | [Flask](python/flask) | SQLAlchemy | <http://localhost:3003> |
| **Python** | [FastAPI](python/fastapi) | SQLAlchemy | <http://localhost:3010> |
| **PHP** | [Laravel](php/laravel) | Eloquent | <http://localhost:3004> |
| **PHP** | [Symfony](php/symfony) | Doctrine | <http://localhost:3013> |
| **Rust** | [Laravel](rust/laravel) | Laravel | <http://localhost:3006> |
| **Java** | [Spring Boot](java/spring) | Spring Data JPA | <http://localhost:3007> |
| **C#** | [ASP.NET Core](csharp/aspnet) | Entity Framework Core | <http://localhost:3008> |
| **Ruby** | [Rails](ruby/rails) | Active Record | <http://localhost:3009> |
| **Elixir** | [Phoenix](elixir/phoenix) | Ecto | <http://localhost:3011> |

They all have token sign-in, a SQLite database, validation, rate limiting, JSON content negotiation and consistent errors. Three more requests compare other kinds of work: `GET /wait` asks a slow service, `GET /primes` keeps the processor busy and `GET /stream` sends 1,000 books one at a time. The same 18 tests hold each API to it all.

## Try it

You need Docker. The first build takes several minutes, most of it compiling Rust.

```bash
docker compose up -d --build --wait
```

Open <http://localhost:3000>, pick a request and send it to all of them. The app shows each answer side by side and highlights where one differs. If port 3000 is taken, put `WEB_PORT=3100` in front of the command.

Or call one directly. The username and password are both `test`:

```bash
TOKEN=$(curl -s -X POST -u test:test localhost:3001/login | jq -r .data.access_token)

curl -H "Authorization: Bearer $TOKEN" localhost:3001/books
curl -H "Authorization: Bearer $TOKEN" --json '{"title":"Dune","author":"Frank Herbert"}' localhost:3001/books
```

The web app also puts every API behind one address: `localhost:3000/api/go-gin/books`, `localhost:3000/api/python-flask/books` and so on.

## The contract

[`openapi.yaml`](openapi.yaml) describes it, and [`conformance/`](conformance) tests it. The same tests run against every API:

```bash
BASE_URL=http://localhost:3001 node --test conformance/books.test.mjs
```

The last test uses up the minute's requests on purpose, so that API answers 429 until the minute is over.

## Benchmarks

```bash
./bench/run.sh
```

This takes about 105 minutes, or 8 for each API, and needs Node 20 or later and 8 cores for Docker. It updates `web/data/benchmarks.json`, which the Benchmarks page draws from.

Besides eight kinds of request, it measures how long each API takes to start and to warm up, how it copes with 1 to 512 clients, and how much faster it gets with 2 and 4 cores. To measure only some APIs, or for a quick trial, see the settings at the top of [`bench/run.sh`](bench/run.sh).

To keep it fair, each API runs alone in a fresh container with a processor core to itself and 512 MB of memory, the same 100 books and the same SQLite settings. [k6](https://k6.io) calls it directly from the same Docker network. Each result is the median of three runs after a warm-up.

The results compare these particular setups, not the languages in general. The framework, database library and server count for a lot. One core also hides what Phoenix does best, which is spreading its work over many, so look at the results with more cores too.

## Under stress

```bash
node conformance/stress.mjs
```

This puts each API through ten kinds of trouble, such as a 20 MB request, 500 stalled clients and being killed while saving, and says whether it coped. It takes about 15 minutes once the images are built, and updates `web/data/stress.json`, which the Stress page draws from. `APIS=go-gin,java-spring` runs only those, but then set `OUTPUT` to another file too, or theirs will be the only results left.

## Settings

| Variable       | Default       | What it does                                                       |
| -------------- | ------------- | ------------------------------------------------------------------ |
| `JWT_SECRET`   | a sample one  | Signs tokens. Use at least 32 characters.                          |
| `RATE_LIMIT`   | `100`         | Requests each client may make in a minute                          |
| `ACCESS_LOG`   | `on`          | `off` stops the APIs logging every request                         |
| `CORES`        | `1`           | How many cores each API makes use of. Set `API_CPUS` to match. Above 1, some APIs count the rate limit in each process. |
| `WEB_PORT`     | `3000`        | The web app's port. `GO_GIN_PORT` and so on work too.              |

This is for learning: the sign-in is a fixed test account, and every port is open only to your own machine.

## Work on it

```bash
docker compose up -d --build --wait go-gin go-laravel javascript-express javascript-hono php-laravel php-symfony python-flask python-fastapi rust-laravel java-spring csharp-aspnet ruby-rails elixir-phoenix
cd web && npm install && npm run dev
```

After changing an API, rebuild it with `docker compose up -d --build --wait go-gin`, or whichever one it is. Rebuilding starts it with an empty database.

To add another language or framework, follow the checklist in [`CLAUDE.md`](CLAUDE.md#adding-a-service).

## Not here yet

- Deployment to AWS API Gateway
