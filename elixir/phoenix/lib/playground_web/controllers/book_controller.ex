defmodule PlaygroundWeb.BookController do
  use Phoenix.Controller, formats: [:json]
  import Plug.Conn
  import PlaygroundWeb.Envelope
  alias Playground.Books

  action_fallback PlaygroundWeb.FallbackController

  plug :read_input when action in [:create, :update]

  def index(conn, _params) do
    okay(conn, Books.list())
  end

  def show(conn, %{"id" => id}) do
    with {:ok, book} <- Books.find(id) do
      okay(conn, book)
    end
  end

  def create(conn, _params) do
    with {:ok, input} <- parse(conn.assigns.body),
         {:ok, book} <- Books.create(input) do
      okay(conn, book, 201)
    end
  end

  def update(conn, %{"id" => id}) do
    with {:ok, book} <- Books.find(id),
         {:ok, input} <- parse(conn.assigns.body),
         {:ok, book} <- Books.update(book, input) do
      okay(conn, book)
    end
  end

  def delete(conn, %{"id" => id}) do
    with {:ok, book} <- Books.find(id),
         {:ok, _book} <- Books.delete(book) do
      send_resp(conn, 204, "")
    end
  end

  # Only reads it. Whether it makes sense is checked after finding the book, as a missing one matters more.
  defp read_input(conn, _opts) do
    case read_body(conn) do
      {:ok, body, conn} -> assign(conn, :body, body)
      {:more, _start, conn} -> assign(conn, :body, "")
    end
  end

  defp parse(body) do
    case Jason.decode(body) do
      {:ok, input} when is_map(input) -> {:ok, input}
      {:ok, _other} -> {:ok, %{}}
      {:error, _reason} -> {:error, :bad_json}
    end
  end
end
