package main

import (
	"math"
	"mime"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// rateLimit allows each client a number of requests a minute, counted in this process.
func rateLimit(limit int) gin.HandlerFunc {
	var mu sync.Mutex
	counts := map[string]int{}
	resets := time.Now().Add(time.Minute)

	return func(c *gin.Context) {
		mu.Lock()
		now := time.Now()
		if now.After(resets) {
			clear(counts)
			resets = now.Add(time.Minute)
		}
		counts[c.ClientIP()]++
		used, wait := counts[c.ClientIP()], resets.Sub(now)
		mu.Unlock()

		c.Header("X-RateLimit-Limit", strconv.Itoa(limit))
		c.Header("X-RateLimit-Remaining", strconv.Itoa(max(0, limit-used)))
		if used > limit {
			c.Header("Retry-After", strconv.Itoa(int(math.Ceil(wait.Seconds()))))
			fail(c, http.StatusTooManyRequests, "Too many requests.")
		}
	}
}

// negotiate turns away clients that will not accept JSON, or that send anything else.
func negotiate(c *gin.Context) {
	if c.GetHeader("Accept") != "" && c.NegotiateFormat(gin.MIMEJSON) == "" {
		fail(c, http.StatusNotAcceptable, "This API only responds with application/json.")
		return
	}

	if c.Request.ContentLength != 0 {
		if sent, _, _ := mime.ParseMediaType(c.GetHeader("Content-Type")); sent != gin.MIMEJSON {
			fail(c, http.StatusUnsupportedMediaType, "Request bodies must be application/json.")
		}
	}
}
