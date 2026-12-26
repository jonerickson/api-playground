package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func primes(c *gin.Context) {
	const below = 100_000
	okay(c, http.StatusOK, gin.H{"below": below, "count": countPrimes(below)})
}

func countPrimes(below int) int {
	marked := make([]bool, below)
	for i := 2; i*i < below; i++ {
		if !marked[i] {
			for j := i * i; j < below; j += i {
				marked[j] = true
			}
		}
	}

	count := 0
	for i := 2; i < below; i++ {
		if !marked[i] {
			count++
		}
	}
	return count
}
