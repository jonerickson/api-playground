defmodule Playground.Books do
  import Ecto.Query
  alias Playground.{Book, Repo}

  # SQLite cannot hold a larger number.
  @largest_id 2 ** 63 - 1

  def list, do: Repo.all(from b in Book, order_by: b.id)

  def find(id) do
    with true <- id =~ ~r/\A\d+\z/,
         number when number <= @largest_id <- String.to_integer(id),
         %Book{} = book <- Repo.get(Book, number) do
      {:ok, book}
    else
      _ -> {:error, :no_book}
    end
  end

  def create(params), do: %Book{} |> Book.changeset(params) |> Repo.insert()
  def update(book, params), do: book |> Book.changeset(params) |> Repo.update()
  def delete(book), do: Repo.delete(book)
end
