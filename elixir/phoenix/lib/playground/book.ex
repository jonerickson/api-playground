defmodule Playground.Book do
  use Ecto.Schema
  import Ecto.Changeset

  @derive {Jason.Encoder, only: [:id, :title, :author]}
  schema "books" do
    field :title, :string
    field :author, :string
  end

  def changeset(book, params) do
    book
    |> cast(params, [:title, :author])
    |> update_change(:title, &trim/1)
    |> update_change(:author, &trim/1)
    |> validate_required([:title, :author])
    |> validate_length(:title, max: 255, count: :codepoints)
    |> validate_length(:author, max: 255, count: :codepoints)
  end

  defp trim(nil), do: nil
  defp trim(text), do: String.trim(text)
end
