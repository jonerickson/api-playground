FROM ruby:4.0-alpine AS base
WORKDIR /app
RUN apk add --no-cache tzdata
ENV HOME=/tmp RAILS_ENV=production BUNDLE_DEPLOYMENT=1 BUNDLE_PATH=/usr/local/bundle

FROM base AS build
RUN apk add --no-cache build-base yaml-dev
COPY Gemfile Gemfile.lock ./
RUN bundle install

FROM base
COPY --from=build /usr/local/bundle /usr/local/bundle
COPY . .
RUN mkdir -p tmp log && chown -R nobody .
USER nobody

EXPOSE 3000
ENTRYPOINT ["./entrypoint.sh"]
