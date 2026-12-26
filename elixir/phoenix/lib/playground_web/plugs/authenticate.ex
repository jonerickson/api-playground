defmodule PlaygroundWeb.Authenticate do
  import Plug.Conn
  import PlaygroundWeb.Envelope

  def init(opts), do: opts

  def call(conn, _opts) do
    with {:ok, token} <- credentials(conn, "bearer"),
         {:ok, claims} <- Playground.Token.verify_and_validate(token) do
      assign(conn, :username, claims["sub"])
    else
      _ -> fail(conn, 401, "Unauthenticated.")
    end
  end

  @doc "What follows the scheme, which may be written in any case."
  def credentials(conn, scheme) do
    with [header | _] <- get_req_header(conn, "authorization"),
         [sent, credentials] <- String.split(header, " ", parts: 2),
         ^scheme <- String.downcase(sent) do
      {:ok, credentials}
    else
      _ -> :error
    end
  end
end
