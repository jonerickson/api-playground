package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	// JWTSecret is what tokens are signed with.
	JWTSecret []byte
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{JWTSecret: []byte(env.Require("JWT_SECRET"))}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
