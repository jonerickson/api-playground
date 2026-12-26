defmodule PlaygroundWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :playground

  plug Plug.Telemetry, event_prefix: [:phoenix, :endpoint]
  plug PlaygroundWeb.LimitRequests
  plug PlaygroundWeb.Negotiate
  plug Plug.Head

  # No Plug.Parsers: it would report a bad body before a missing book. BookController reads the body.
  plug PlaygroundWeb.Router
end
