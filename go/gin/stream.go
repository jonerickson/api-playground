package main

import (
	"encoding/json/v2"
	"fmt"
	"io"

	"github.com/gin-gonic/gin"
)

func stream(c *gin.Context) {
	c.Header("Content-Type", "application/x-ndjson")

	var n uint
	// Gin flushes after every step, and stops if the client goes away.
	c.Stream(func(w io.Writer) bool {
		n++
		line, err := json.Marshal(Book{ID: n, Title: fmt.Sprintf("Book %d", n), Author: fmt.Sprintf("Author %d", n)})
		must(err)
		_, err = w.Write(append(line, '\n'))
		return err == nil && n < 1000
	})
}
