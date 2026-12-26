defmodule PlaygroundWeb.Router do
  use Phoenix.Router, helpers: false

  pipeline :signed_in do
    plug PlaygroundWeb.Authenticate
  end

  scope "/", PlaygroundWeb do
    get "/", SessionController, :about
    post "/login", SessionController, :create
  end

  scope "/", PlaygroundWeb do
    pipe_through :signed_in

    get "/me", SessionController, :show

    get "/wait", WaitController, :show
    get "/primes", PrimeController, :show
    get "/stream", StreamController, :show

    # Not resources, which would also answer PATCH.
    get "/books", BookController, :index
    post "/books", BookController, :create
    get "/books/:id", BookController, :show
    put "/books/:id", BookController, :update
    delete "/books/:id", BookController, :delete
  end

  scope "/", PlaygroundWeb do
    for path <- ~w(/ /login /me /wait /primes /stream /books /books/:id) do
      match :*, path, FallbackController, :method_not_allowed
    end

    match :*, "/*path", FallbackController, :not_found
  end
end
