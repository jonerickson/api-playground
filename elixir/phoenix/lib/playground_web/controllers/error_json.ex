defmodule PlaygroundWeb.ErrorJSON do
  @moduledoc "Answers for exceptions, which Phoenix logs itself."

  def render("500.json", _assigns), do: %{status: "error", message: "Something went wrong."}

  def render(template, _assigns) do
    %{status: "error", message: Phoenix.Controller.status_message_from_template(template) <> "."}
  end
end
