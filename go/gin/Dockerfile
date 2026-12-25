FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 go build -o /api .

FROM alpine:3.22
WORKDIR /app
RUN chown nobody .
USER nobody
COPY --from=build /api /usr/local/bin/api
EXPOSE 3000
ENTRYPOINT ["api"]
