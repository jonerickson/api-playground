defmodule Playground.MixProject do
  use Mix.Project

  def project do
    [
      app: :playground,
      version: "0.1.0",
      elixir: "~> 1.20",
      start_permanent: Mix.env() == :prod,
      deps: deps()
    ]
  end

  def application do
    [mod: {Playground.Application, []}, extra_applications: [:logger]]
  end

  defp deps do
    [
      {:bandit, "~> 1.16"},
      {:ecto_sql, "~> 3.15"},
      {:ecto_sqlite3, "~> 0.27.0"},
      {:hammer, "~> 7.6"},
      {:jason, "~> 1.4"},
      {:joken, "~> 2.8"},
      {:phoenix, "~> 1.8.19"},
      {:req, "~> 0.7"}
    ]
  end
end
