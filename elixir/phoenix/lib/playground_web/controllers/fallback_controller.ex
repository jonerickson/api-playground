defmodule PlaygroundWeb.FallbackController do
  @moduledoc "Turns what went wrong into an answer."
  use Phoenix.Controller, formats: [:json]
  import PlaygroundWeb.Envelope

  def call(conn, {:error, :no_book}), do: fail(conn, 404, "The book could not be found.")
  def call(conn, {:error, :bad_json}), do: fail(conn, 400, "The request body is not valid JSON.")

  def call(conn, {:error, :no_answer}),
    do: fail(conn, 502, "The slow service did not answer.")

  def call(conn, {:error, %Ecto.Changeset{} = changeset}) do
    details =
      Ecto.Changeset.traverse_errors(changeset, fn {message, values} ->
        Enum.reduce(values, message, fn {name, value}, text ->
          String.replace(text, "%{#{name}}", fn _ -> to_string(value) end)
        end)
      end)

    fail(conn, 422, "The request validation failed.", %{details: details})
  end

  # The router sends requests for pages and methods that do not exist here.
  def call(conn, :not_found), do: fail(conn, 404, "The page could not be found.")
  def call(conn, :method_not_allowed), do: fail(conn, 405, "The method is not allowed.")
end
