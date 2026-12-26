defmodule PlaygroundWeb.PrimeController do
  use Phoenix.Controller, formats: [:json]
  import PlaygroundWeb.Envelope
  alias Playground.Primes

  @below 100_000

  def show(conn, _params) do
    okay(conn, %{below: @below, count: Primes.count(@below)})
  end
end
