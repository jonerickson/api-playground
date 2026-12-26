import Config

# Write-ahead logging and synchronous = NORMAL are the adapter's defaults.
config :playground, Playground.Repo,
  database: System.get_env("DATABASE_PATH", "database.sqlite"),
  busy_timeout: 5000

config :playground, PlaygroundWeb.Endpoint,
  http: [ip: {0, 0, 0, 0}, port: String.to_integer(System.get_env("PORT", "3000"))]

config :playground, rate_limit: String.to_integer(System.get_env("RATE_LIMIT", "100"))

config :playground, upstream_url: System.get_env("UPSTREAM_URL", "http://upstream:3000")

config :joken,
  default_signer: [signer_alg: "HS256", key_octet: System.fetch_env!("JWT_SECRET")]

config :logger, level: if(System.get_env("ACCESS_LOG") == "off", do: :warning, else: :info)
