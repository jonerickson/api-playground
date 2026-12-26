defmodule Playground.Primes do
  def count(below) do
    marked = below |> :array.new(default: false) |> mark(2, below)

    Enum.reduce(2..(below - 1), 0, fn number, count ->
      if :array.get(number, marked), do: count, else: count + 1
    end)
  end

  defp mark(marked, i, below) when i * i >= below, do: marked

  defp mark(marked, i, below) do
    if :array.get(i, marked) do
      mark(marked, i + 1, below)
    else
      (i * i)..(below - 1)//i
      |> Enum.reduce(marked, fn multiple, marked -> :array.set(multiple, true, marked) end)
      |> mark(i + 1, below)
    end
  end
end
