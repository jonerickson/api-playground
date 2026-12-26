package services

import (
	"context"
	"net/http"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/httpclient"
)

type Services struct {
	// JWTSecret is what tokens are signed with.
	JWTSecret []byte
	// Upstream is the slow service.
	Upstream *httpclient.Client
}

func New(env *config.Env, app *laravel.App) Services {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	// Go keeps only two idle connections to a host, so busy moments would open a new one for almost every request.
	transport.MaxIdleConns = 1024
	transport.MaxIdleConnsPerHost = 1024

	return Services{
		JWTSecret: []byte(env.Require("JWT_SECRET")),
		Upstream:  httpclient.BaseURL(env.String("UPSTREAM_URL")).Transport(transport).Timeout(5 * time.Second),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
