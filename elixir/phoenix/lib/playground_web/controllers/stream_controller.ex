defmodule PlaygroundWeb.StreamController do
  use Phoenix.Controller, formats: [:json]
  import Plug.Conn
  alias Playground.Book

  def show(conn, _params) do
    conn =
      conn
      |> put_resp_content_type("application/x-ndjson")
      # Stops Bandit compressing it, which would hold lines back.
      |> put_resp_header("cache-control", "no-transform")
      |> send_chunked(200)

    Enum.reduce_while(1..1000, conn, fn n, conn ->
      book = %Book{id: n, title: "Book #{n}", author: "Author #{n}"}

      case chunk(conn, [Jason.encode!(book), "\n"]) do
        {:ok, conn} -> {:cont, conn}
        {:error, _reason} -> {:halt, conn}
      end
    end)
  end
end
