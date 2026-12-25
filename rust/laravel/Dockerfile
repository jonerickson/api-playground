FROM rust:1.99-alpine AS build
RUN apk add --no-cache musl-dev make cmake g++ perl
WORKDIR /src
COPY . .
RUN cargo build --release --locked && rustc --version > /rust-version

FROM alpine:3.22
WORKDIR /app
COPY --from=build /src/target/release/api-playground-rust-laravel /usr/local/bin/api
COPY --from=build /rust-version /etc/rust-version
COPY storage ./storage
RUN mkdir public && chown -R nobody .
USER nobody
ENV APP_ENV=production APP_DEBUG=false APP_BASE_PATH=/app SERVER_HOST=0.0.0.0 SERVER_PORT=3000 \
    DB_CONNECTION=sqlite CACHE_STORE=memory
EXPOSE 3000
COPY entrypoint.sh /usr/local/bin/
ENTRYPOINT ["entrypoint.sh"]
