// Package envelope gives every response the shape that all the playground's APIs share.
package envelope

import (
	"errors"
	"mime"
	"net/http"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/validation"
	"go.laravel.com/web"
)

type success struct {
	Status string `json:"status"`
	Data   any    `json:"data"`
}

type failure struct {
	Status  string            `json:"status"`
	Message string            `json:"message"`
	Details validation.Errors `json:"details,omitempty"`
}

func Okay(data any) *web.Response {
	return web.JSON(success{Status: "okay", Data: data})
}

// Error rewrites the response Laravel made for an error, keeping its status and headers.
func Error(r *web.Request, res *web.Response, err error) *web.Response {
	body := failure{Status: "error", Message: web.PublicMessage(r, err)}

	if invalid, ok := errors.AsType[*web.InputError](err); ok && res.Status == http.StatusUnprocessableEntity {
		body.Message = "The request validation failed."
		body.Details = invalid.Fields
	} else if _, missing := errors.AsType[*db.NotFoundError](err); missing {
		body.Message = "The book could not be found."
	} else if message, ok := messages[res.Status]; ok {
		body.Message = message
	}

	return res.WithBody(web.JSON(body))
}

var messages = map[int]string{
	http.StatusBadRequest:          "The request body is not valid JSON.",
	http.StatusNotFound:            "The page could not be found.",
	http.StatusMethodNotAllowed:    "The method is not allowed.",
	http.StatusTooManyRequests:     "Too many requests.",
	http.StatusInternalServerError: "Something went wrong.",
}

// Negotiate turns away clients that will not accept JSON, or that send anything else.
type Negotiate struct{}

func (Negotiate) Handle(r *web.Request, next web.Next) *web.Response {
	if !r.Accepts("application/json") {
		return web.Abortf(http.StatusNotAcceptable, "This API only responds with application/json.")
	}
	// IsJSON would let through every type that ends in +json.
	if sent, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); r.ContentLength != 0 && sent != "application/json" {
		return web.Abortf(http.StatusUnsupportedMediaType, "Request bodies must be application/json.")
	}
	// No page's address ends in a slash, but Laravel has already taken it off r.URL.
	if path, _, _ := strings.Cut(r.RequestURI, "?"); path != "/" && strings.HasSuffix(path, "/") {
		return web.Abortf(http.StatusNotFound, "The page could not be found.")
	}

	return next(r)
}
