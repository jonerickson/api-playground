package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// read is every method that a page to read answers. Gin does not add HEAD to GET by itself.
var read = []string{http.MethodGet, http.MethodHead}

func newRouter(db *gorm.DB, secret []byte, limit int) *gin.Engine {
	router := gin.New()
	router.HandleMethodNotAllowed = true
	router.RedirectTrailingSlash = false
	// Without this, clients could choose their own rate-limit key with X-Forwarded-For.
	router.SetTrustedProxies(nil)
	if env("ACCESS_LOG", "on") != "off" {
		router.Use(gin.Logger())
	}
	router.Use(gin.CustomRecovery(func(c *gin.Context, _ any) {
		fail(c, http.StatusInternalServerError, "Something went wrong.")
	}), rateLimit(limit), negotiate)

	router.NoRoute(func(c *gin.Context) {
		fail(c, http.StatusNotFound, "The page could not be found.")
	})
	router.NoMethod(func(c *gin.Context) {
		fail(c, http.StatusMethodNotAllowed, "The method is not allowed.")
	})

	router.Match(read, "/", func(c *gin.Context) {
		okay(c, http.StatusOK, gin.H{
			"message":   "Okay",
			"language":  "Go",
			"framework": "Gin",
			"packages":  []string{"GORM", "golang-jwt"},
		})
	})
	router.POST("/login", login(secret))

	private := router.Group("/", authenticate(secret))
	private.Match(read, "/me", me)

	books := bookHandler{db}
	private.Match(read, "/books", books.index)
	private.POST("/books", books.store)
	private.Match(read, "/books/:id", books.show)
	private.PUT("/books/:id", books.update)
	private.DELETE("/books/:id", books.destroy)

	private.Match(read, "/wait", wait(env("UPSTREAM_URL", "")))
	private.Match(read, "/primes", primes)
	private.Match(read, "/stream", stream)

	return router
}

func okay(c *gin.Context, code int, data any) {
	c.JSON(code, gin.H{"status": "okay", "data": data})
}

func fail(c *gin.Context, code int, message string) {
	c.AbortWithStatusJSON(code, gin.H{"status": "error", "message": message})
}

func invalid(c *gin.Context, details map[string][]string) {
	c.AbortWithStatusJSON(http.StatusUnprocessableEntity, gin.H{
		"status":  "error",
		"message": "The request validation failed.",
		"details": details,
	})
}
