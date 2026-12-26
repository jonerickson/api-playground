defmodule Playground.Token do
  use Joken.Config

  @lifetime 60 * 60

  # Joken checks when a token ends, but only if it says so.
  add_hook(Joken.Hooks.RequiredClaims, ["exp"])

  def lifetime, do: @lifetime

  @impl true
  def token_config do
    default_claims(default_exp: @lifetime, skip: [:aud, :iat, :iss, :jti, :nbf])
  end
end
