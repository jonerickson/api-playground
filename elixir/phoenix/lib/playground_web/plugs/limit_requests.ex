defmodule PlaygroundWeb.LimitRequests do
  import Plug.Conn
  import PlaygroundWeb.Envelope

  @minute :timer.minutes(1)

  def init(opts), do: opts

  def call(conn, _opts) do
    limit = Application.fetch_env!(:playground, :rate_limit)
    conn = put_resp_header(conn, "x-ratelimit-limit", "#{limit}")

    case Playground.RateLimit.hit(conn.remote_ip, @minute, limit) do
      {:allow, count} ->
        put_resp_header(conn, "x-ratelimit-remaining", "#{limit - count}")

      {:deny, wait} ->
        conn
        |> put_resp_header("x-ratelimit-remaining", "0")
        |> put_resp_header("retry-after", "#{max(ceil(wait / 1000), 1)}")
        |> fail(429, "Too many requests.")
    end
  end
end
