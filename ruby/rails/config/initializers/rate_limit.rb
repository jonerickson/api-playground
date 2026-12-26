Rack::Attack.cache.store = ActiveSupport::Cache::MemoryStore.new

# Not request.ip, which believes the X-Forwarded-For header.
Rack::Attack.throttle("client", limit: ENV.fetch("RATE_LIMIT", 100).to_i, period: 60) do |request|
  request.get_header("REMOTE_ADDR")
end

Rack::Attack.throttled_responder = lambda do |request|
  window = request.env["rack.attack.match_data"]
  headers = {
    "content-type" => "application/json",
    "x-ratelimit-limit" => window[:limit].to_s,
    "x-ratelimit-remaining" => "0",
    "retry-after" => (window[:period] - window[:epoch_time] % window[:period]).to_s
  }
  [ 429, headers, [ { status: "error", message: "Too many requests." }.to_json ] ]
end
