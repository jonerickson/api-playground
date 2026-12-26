package main

import (
	"context"
	"encoding/json/v2"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

func wait(url string) gin.HandlerFunc {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	// Go keeps only two idle connections to a host, so busy moments would open a new one for almost every request.
	transport.MaxIdleConns = 1024
	transport.MaxIdleConnsPerHost = 1024
	client := &http.Client{Transport: transport, Timeout: 5 * time.Second}

	return func(c *gin.Context) {
		message, err := ask(c.Request.Context(), client, url)
		if err != nil {
			fail(c, http.StatusBadGateway, "The slow service did not answer.")
			return
		}
		okay(c, http.StatusOK, gin.H{"message": message})
	}
}

func ask(ctx context.Context, client *http.Client, url string) (string, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return "", err
	}
	response, err := client.Do(request)
	if err != nil {
		return "", err
	}
	defer response.Body.Close()

	var answer struct {
		Message *string `json:"message"`
	}
	if response.StatusCode != http.StatusOK {
		return "", errors.New(response.Status)
	}
	if err := json.UnmarshalRead(response.Body, &answer); err != nil {
		return "", err
	}
	if answer.Message == nil {
		return "", errors.New("no message")
	}
	return *answer.Message, nil
}
