import Config

config :playground, ecto_repos: [Playground.Repo]

config :playground, PlaygroundWeb.Endpoint,
  adapter: Bandit.PhoenixAdapter,
  render_errors: [formats: [json: PlaygroundWeb.ErrorJSON], layout: false],
  server: true

config :phoenix, :json_library, Jason
