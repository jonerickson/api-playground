package main

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

const tokenLifetime = time.Hour

func login(secret []byte) gin.HandlerFunc {
	return func(c *gin.Context) {
		username, password, _ := c.Request.BasicAuth()
		if username != "test" || password != "test" {
			fail(c, http.StatusUnauthorized, "Bad username or password.")
			return
		}

		token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.RegisteredClaims{
			Subject:   username,
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(tokenLifetime)),
		}).SignedString(secret)
		if err != nil {
			panic(err)
		}

		okay(c, http.StatusOK, gin.H{
			"access_token": token,
			"type":         "bearer",
			"expires_in":   int(tokenLifetime.Seconds()),
		})
	}
}

func authenticate(secret []byte) gin.HandlerFunc {
	return func(c *gin.Context) {
		scheme, bearer, _ := strings.Cut(c.GetHeader("Authorization"), " ")
		if !strings.EqualFold(scheme, "Bearer") {
			bearer = ""
		}

		var claims jwt.RegisteredClaims
		_, err := jwt.ParseWithClaims(bearer, &claims, func(*jwt.Token) (any, error) {
			return secret, nil
		}, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
		if err != nil {
			fail(c, http.StatusUnauthorized, "Unauthenticated.")
			return
		}

		c.Set("username", claims.Subject)
	}
}

func me(c *gin.Context) {
	okay(c, http.StatusOK, gin.H{"logged_in_as": c.GetString("username")})
}
