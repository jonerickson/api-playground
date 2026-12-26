defmodule PlaygroundWeb.Envelope do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  def okay(conn, data, status \\ 200) do
    conn |> put_status(status) |> json(%{status: "okay", data: data})
  end

  def fail(conn, status, message, details \\ %{}) do
    conn
    |> put_status(status)
    |> json(Map.merge(%{status: "error", message: message}, details))
    |> halt()
  end
end
