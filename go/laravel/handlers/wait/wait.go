package wait

import (
	"net/http"

	"go.laravel.com/web"

	"app/envelope"
	"app/services"
)

type answer struct {
	Message *string `json:"message"`
}

func Show(r *web.Request) *web.Response {
	res, err := services.From(r).Upstream.Get(r, "/")
	if err != nil || res.Status != http.StatusOK {
		return unanswered()
	}
	body, err := res.JSON[answer]()
	if err != nil || body.Message == nil {
		return unanswered()
	}

	return envelope.Okay(body)
}

func unanswered() *web.Response {
	return web.Abortf(http.StatusBadGateway, "The slow service did not answer.")
}
