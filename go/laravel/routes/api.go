package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/envelope"
	"app/handlers/books"
	"app/handlers/primes"
	"app/handlers/sessions"
	"app/handlers/stream"
	"app/handlers/wait"
	"app/tokens"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/", about)
	route.Post("/login", sessions.Store)

	private := route.Middleware(tokens.Authenticate{})
	private.Get("/me", sessions.Show)
	private.Get("/books", books.Index)
	private.Post("/books", books.Store)

	book := private.Middleware(books.Find{})
	book.Get("/books/{book}", books.Show)
	book.Put("/books/{book}", books.Update)
	book.Delete("/books/{book}", books.Destroy)

	private.Get("/wait", wait.Show)
	private.Get("/primes", primes.Show)
	private.Get("/stream", stream.Show)
}

func about(*web.Request) *web.Response {
	return envelope.Okay(map[string]any{
		"message":   "Okay",
		"language":  "Go",
		"framework": "Laravel",
		"packages":  []string{"golang-jwt"},
	})
}
