package stream

import (
	"encoding/json/v2"
	"fmt"
	"io"

	"go.laravel.com/web"

	"app/models"
)

func Show(*web.Request) *web.Response {
	// Laravel flushes every write, and a write fails once the client goes away.
	return web.Stream(func(w io.Writer) error {
		for n := range int64(1000) {
			line, err := json.Marshal(models.Book{ID: n + 1, Title: fmt.Sprintf("Book %d", n+1), Author: fmt.Sprintf("Author %d", n+1)})
			if err != nil {
				return err
			}
			if _, err := w.Write(append(line, '\n')); err != nil {
				return err
			}
		}
		return nil
	}).WithHeader("Content-Type", "application/x-ndjson")
}
