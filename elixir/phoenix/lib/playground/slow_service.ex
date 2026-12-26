defmodule Playground.SlowService do
  @timeout :timer.seconds(5)

  def ask do
    options = [
      finch: [name: Playground.Finch],
      receive_timeout: @timeout,
      request_timeout: @timeout,
      redirect: false,
      retry: false
    ]

    case Req.get(Application.fetch_env!(:playground, :upstream_url), options) do
      {:ok, %{status: 200, body: %{"message" => message}}} when is_binary(message) ->
        {:ok, message}

      _ ->
        {:error, :no_answer}
    end
  end
end
