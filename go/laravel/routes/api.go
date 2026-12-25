package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/envelope"
	"app/handlers/books"
	"app/handlers/sessions"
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
}

func about(*web.Request) *web.Response {
	return envelope.Okay(map[string]any{
		"message":   "Okay",
		"language":  "Go",
		"framework": "Laravel",
		"packages":  []string{"golang-jwt"},
	})
}
