defmodule PlaygroundWeb.SessionController do
  use Phoenix.Controller, formats: [:json]
  import PlaygroundWeb.Envelope
  alias Playground.Token
  alias PlaygroundWeb.Authenticate

  def about(conn, _params) do
    okay(conn, %{
      message: "Okay",
      language: "Elixir",
      framework: "Phoenix",
      packages: ["Ecto", "Bandit", "Joken", "Hammer"]
    })
  end

  def create(conn, _params) do
    with {:ok, encoded} <- Authenticate.credentials(conn, "basic"),
         {:ok, "test:test"} <- Base.decode64(encoded) do
      token = Token.generate_and_sign!(%{"sub" => "test"})
      okay(conn, %{access_token: token, type: "bearer", expires_in: Token.lifetime()})
    else
      _ -> fail(conn, 401, "Bad username or password.")
    end
  end

  def show(conn, _params) do
    okay(conn, %{logged_in_as: conn.assigns.username})
  end
end
