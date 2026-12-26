defmodule Playground.Application do
  use Application

  @impl true
  def start(_type, _args) do
    children = [
      Playground.Repo,
      {Ecto.Migrator, repos: [Playground.Repo]},
      {Playground.RateLimit, clean_period: :timer.minutes(1)},
      # Finch allows 50 connections by default, which would leave callers waiting for one another.
      {Finch,
       name: Playground.Finch,
       pools: %{default: [size: 1024, conn_opts: [transport_opts: [timeout: 5_000]]]}},
      PlaygroundWeb.Endpoint
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: Playground.Supervisor)
  end
end
