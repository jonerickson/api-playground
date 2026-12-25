FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /api .

FROM alpine:3.22
WORKDIR /app
COPY --from=build /api /usr/local/bin/api
COPY storage ./storage
RUN mkdir public && chown -R nobody .
USER nobody
ENV APP_ENV=production APP_DEBUG=false APP_BASE_PATH=/app SERVER_HOST=0.0.0.0 SERVER_PORT=3000 \
    DATABASE_URL=sqlite:storage/database.sqlite CACHE_STORE=memory
EXPOSE 3000
COPY entrypoint.sh /usr/local/bin/
ENTRYPOINT ["entrypoint.sh"]
