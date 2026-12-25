package main

import (
	"encoding/json/jsontext"
	"encoding/json/v2"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type Book struct {
	ID     uint   `json:"id" gorm:"primaryKey"`
	Title  string `json:"title" gorm:"size:255;not null"`
	Author string `json:"author" gorm:"size:255;not null"`
}

type bookHandler struct {
	db *gorm.DB
}

func (h bookHandler) index(c *gin.Context) {
	books := []Book{}
	must(h.db.Order("id").Find(&books).Error)
	okay(c, http.StatusOK, books)
}

func (h bookHandler) show(c *gin.Context) {
	if book, found := h.find(c); found {
		okay(c, http.StatusOK, book)
	}
}

func (h bookHandler) store(c *gin.Context) {
	var book Book
	if fill(c, &book, true) {
		must(h.db.Create(&book).Error)
		okay(c, http.StatusCreated, book)
	}
}

func (h bookHandler) update(c *gin.Context) {
	book, found := h.find(c)
	if found && fill(c, &book, false) {
		must(h.db.Save(&book).Error)
		okay(c, http.StatusOK, book)
	}
}

func (h bookHandler) destroy(c *gin.Context) {
	if book, found := h.find(c); found {
		must(h.db.Delete(&book).Error)
		c.Status(http.StatusNoContent)
	}
}

func (h bookHandler) find(c *gin.Context) (book Book, found bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err == nil {
		err = h.db.First(&book, "id = ?", id).Error
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			panic(err)
		}
	}
	if err != nil {
		fail(c, http.StatusNotFound, "The book could not be found.")
		return book, false
	}
	return book, true
}

// fill copies the request's fields onto the book, or responds with what is wrong with them.
// Fields left out are only an error when all of them are required.
func fill(c *gin.Context, book *Book, required bool) bool {
	var input any
	if err := json.UnmarshalRead(c.Request.Body, &input, jsontext.AllowDuplicateNames(true)); err != nil {
		fail(c, http.StatusBadRequest, "The request body is not valid JSON.")
		return false
	}
	fields, _ := input.(map[string]any)

	details := map[string][]string{}
	for name, target := range map[string]*string{"title": &book.Title, "author": &book.Author} {
		value, present := fields[name]
		if !present && !required {
			continue
		}

		text, _ := value.(string)
		text = strings.TrimSpace(text)
		switch {
		case text == "":
			details[name] = []string{"This field is required and must be text."}
		case utf8.RuneCountInString(text) > 255:
			details[name] = []string{"This field must be 255 characters or fewer."}
		default:
			*target = text
		}
	}

	if len(details) > 0 {
		invalid(c, details)
		return false
	}
	return true
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}
