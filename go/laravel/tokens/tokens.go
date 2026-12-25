package tokens

import (
	"context"
	"net/http"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"go.laravel.com/web"

	"app/services"
)

const Lifetime = time.Hour

type usernameKey struct{}

func Issue(ctx context.Context, username string) (string, error) {
	return jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.RegisteredClaims{
		Subject:   username,
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(Lifetime)),
	}).SignedString(services.From(ctx).JWTSecret)
}

// Authenticate only lets a request through when it carries a valid token.
type Authenticate struct{}

func (Authenticate) Handle(r *web.Request, next web.Next) *web.Response {
	var claims jwt.RegisteredClaims
	_, err := jwt.ParseWithClaims(r.BearerToken(), &claims, func(*jwt.Token) (any, error) {
		return services.From(r).JWTSecret, nil
	}, jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
	if err != nil {
		return web.Abortf(http.StatusUnauthorized, "Unauthenticated.")
	}

	return next(r.WithContext(context.WithValue(r, usernameKey{}, claims.Subject)))
}

// Username is who the request's token belongs to.
func Username(ctx context.Context) string {
	username, _ := ctx.Value(usernameKey{}).(string)
	return username
}
