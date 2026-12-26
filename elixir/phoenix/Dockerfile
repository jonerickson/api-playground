FROM elixir:1.20-alpine AS build

RUN apk add --no-cache build-base git
WORKDIR /app
ENV MIX_ENV=prod
RUN mix local.hex --force && mix local.rebar --force
COPY mix.exs mix.lock ./
RUN mix deps.get --only prod
COPY config/config.exs config/
RUN mix deps.compile
COPY . .
RUN mix release

FROM elixir:1.20-alpine

WORKDIR /app
COPY --from=build /app/_build/prod/rel/playground ./
RUN chown -R nobody .
USER nobody
ENV HOME=/tmp

EXPOSE 3000
CMD ["bin/playground", "start"]
