package sessions

import (
	"net/http"

	"go.laravel.com/web"

	"app/envelope"
	"app/tokens"
)

func Store(r *web.Request) *web.Response {
	username, password, _ := r.BasicAuth()
	if username != "test" || password != "test" {
		return web.Abortf(http.StatusUnauthorized, "Bad username or password.")
	}

	token, err := tokens.Issue(r, username)
	if err != nil {
		return web.Fail(err)
	}

	return envelope.Okay(map[string]any{
		"access_token": token,
		"type":         "bearer",
		"expires_in":   int(tokens.Lifetime.Seconds()),
	})
}

func Show(r *web.Request) *web.Response {
	return envelope.Okay(map[string]string{"logged_in_as": tokens.Username(r)})
}
