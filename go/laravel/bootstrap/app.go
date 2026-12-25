package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/middleware"
	"go.laravel.com/web"

	"app/database/migrations"
	"app/envelope"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	var rateLimit int

	return laravel.Options{
		Configure: func(cfg *config.Config, env *config.Env) {
			rateLimit = env.Int("RATE_LIMIT", 100)
			cfg.Database.Init = []string{"pragma synchronous = normal"}
		},
		Routes: laravel.Routes{API: routes.API, APIPrefix: "/"},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Replace(middleware.TrustHosts{Hosts: []string{"localhost", "127.0.0.1", "go-laravel"}})
			m.Global.Append(middleware.ThrottlePerMinute(rateLimit), envelope.Negotiate{})
		},
		Errors:     web.Errors{Respond: envelope.Error},
		Drivers:    []db.Driver{sqlite.Driver},
		Migrations: migrations.All,
		Services:   laravel.BuildServices(services.New),
	}
}
