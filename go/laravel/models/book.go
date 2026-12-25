package models

import "go.laravel.com/model"

type Book struct {
	model.Model
	ID     int64  `json:"id"`
	Title  string `json:"title"`
	Author string `json:"author"`
}
