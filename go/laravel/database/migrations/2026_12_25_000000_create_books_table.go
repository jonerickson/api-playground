package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createBooksTable(ctx context.Context) error {
	return schema.Create(ctx, "books", func(table *schema.Blueprint) {
		table.ID()
		table.String("title")
		table.String("author")
	})
}
