package primes

import (
	"go.laravel.com/web"

	"app/envelope"
)

type answer struct {
	Below int `json:"below"`
	Count int `json:"count"`
}

func Show(*web.Request) *web.Response {
	const below = 100_000
	return envelope.Okay(answer{Below: below, Count: countPrimes(below)})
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
