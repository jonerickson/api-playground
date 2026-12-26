defmodule PlaygroundWeb.Negotiate do
  @moduledoc "Turns away clients that will not accept JSON, or that send anything else."
  import Plug.Conn
  import PlaygroundWeb.Envelope

  @accepted ["*/*", "application/*", "application/json"]

  def init(opts), do: opts

  def call(conn, _opts) do
    cond do
      not Enum.any?(media_types(conn, "accept", "*/*"), &(&1 in @accepted)) ->
        fail(conn, 406, "This API only responds with application/json.")

      has_body?(conn) and media_types(conn, "content-type", "") != ["application/json"] ->
        fail(conn, 415, "Request bodies must be application/json.")

      # The router ignores a slash at the end, but no page's address has one.
      conn.request_path != "/" and String.ends_with?(conn.request_path, "/") ->
        fail(conn, 404, "The page could not be found.")

      true ->
        conn
    end
  end

  defp has_body?(conn) do
    get_req_header(conn, "transfer-encoding") != [] or
      get_req_header(conn, "content-length") not in [[], ["0"]]
  end

  defp media_types(conn, header, default) do
    value = conn |> get_req_header(header) |> Enum.join(",")

    for type <- String.split(if(value == "", do: default, else: value), ",") do
      type |> String.split(";") |> hd() |> String.trim() |> String.downcase()
    end
  end
end
