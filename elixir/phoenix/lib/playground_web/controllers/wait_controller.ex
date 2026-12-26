defmodule PlaygroundWeb.WaitController do
  use Phoenix.Controller, formats: [:json]
  import PlaygroundWeb.Envelope
  alias Playground.SlowService

  action_fallback PlaygroundWeb.FallbackController

  def show(conn, _params) do
    with {:ok, message} <- SlowService.ask() do
      okay(conn, %{message: message})
    end
  end
end
