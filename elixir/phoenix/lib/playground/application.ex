defmodule Playground.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Playground.Repo,
      {Ecto.Migrator, repos: [Playground.Repo]},
      {Playground.RateLimit, clean_period: :timer.minutes(1)},
      PlaygroundWeb.Endpoint
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Playground.Supervisor)
  end
end
