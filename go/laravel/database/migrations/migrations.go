package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "2026_12_25_000000_create_books_table", Run: createBooksTable},
}
