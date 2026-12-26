Rails.application.routes.draw do
  # Without a format, "/books/1.0" asks for book "1.0" rather than for book 1 as a "0" file.
  scope format: false do
    root "sessions#about"
    post "/login", to: "sessions#create"
    get "/me", to: "sessions#show"
    get "/wait", to: "waits#show"
    get "/primes", to: "primes#show"
    get "/stream", to: "streams#show"

    get "/books", to: "books#index"
    post "/books", to: "books#create"
    scope constraints: { id: %r{[^/]+} } do
      get "/books/:id", to: "books#show"
      put "/books/:id", to: "books#update"
      delete "/books/:id", to: "books#destroy"
      match "/books/:id", to: "errors#method_not_allowed", via: :all
    end

    match "/", to: "errors#method_not_allowed", via: :all
    match "/login", to: "errors#method_not_allowed", via: :all
    match "/me", to: "errors#method_not_allowed", via: :all
    match "/wait", to: "errors#method_not_allowed", via: :all
    match "/primes", to: "errors#method_not_allowed", via: :all
    match "/stream", to: "errors#method_not_allowed", via: :all
    match "/books", to: "errors#method_not_allowed", via: :all
    match "*path", to: "errors#not_found", via: :all
  end
end
