package books

import (
	"context"
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/envelope"
	"app/models"
)

type StoreBook struct {
	Title  string `json:"title"`
	Author string `json:"author"`
}

func (f *StoreBook) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Author, rule.Required, rule.Max(255)),
	)
}

type UpdateBook struct {
	Title  validation.Sometimes[string] `json:"title"`
	Author validation.Sometimes[string] `json:"author"`
}

func (f *UpdateBook) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.Author, rule.Required, rule.Max(255)),
	)
}

// validate also refuses an empty body, which Laravel reads as one without fields.
func validate[T any](r *web.Request) (T, error) {
	if r.ContentLength == 0 {
		var none T
		return none, &web.Error{Status: http.StatusBadRequest}
	}

	return r.Validate[T]()
}

type bookKey struct{}

// Find loads the route's book. It is middleware because Laravel reads the body before a handler
// runs, and a missing book is reported before a bad body.
type Find struct{}

func (Find) Handle(r *web.Request, next web.Next) *web.Response {
	book, err := model.FromRoute[models.Book](r)
	if err != nil {
		return web.Fail(err)
	}

	return next(r.WithContext(context.WithValue(r, bookKey{}, book)))
}

func found(r *web.Request) models.Book {
	return r.Value(bookKey{}).(models.Book)
}

func Index(r *web.Request) *web.Response {
	books, err := model.Query[models.Book]().OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return envelope.Okay(books)
}

func Show(r *web.Request) *web.Response {
	book := found(r)
	return envelope.Okay(book)
}

func Store(r *web.Request) *web.Response {
	form, err := validate[StoreBook](r)
	if err != nil {
		return web.Fail(err)
	}

	book := models.Book{Title: form.Title, Author: form.Author}
	if err := model.Create(r, &book); err != nil {
		return web.Fail(err)
	}

	return envelope.Okay(book).WithStatus(http.StatusCreated)
}

func Update(r *web.Request) *web.Response {
	book := found(r)
	form, err := validate[UpdateBook](r)
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &book, db.Values{"title": form.Title, "author": form.Author}); err != nil {
		return web.Fail(err)
	}

	return envelope.Okay(book)
}

func Destroy(r *web.Request) *web.Response {
	book := found(r)
	if err := model.Delete(r, &book); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
