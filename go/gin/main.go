package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

const pragmas = "?_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=busy_timeout(5000)"

func main() {
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		log.Fatal("JWT_SECRET must be set")
	}

	limit, err := strconv.Atoi(env("RATE_LIMIT", "100"))
	if err != nil || limit < 1 {
		log.Fatal("RATE_LIMIT must be a positive whole number")
	}

	db, err := gorm.Open(sqlite.Open(env("DATABASE_URL", "database.sqlite")+pragmas), &gorm.Config{TranslateError: true})
	if err != nil {
		log.Fatal(err)
	}
	pool, err := db.DB()
	if err != nil {
		log.Fatal(err)
	}
	// Go would open one for every request, and SQLite gives up when too many wait to write.
	pool.SetMaxOpenConns(10)
	pool.SetMaxIdleConns(10)

	if err := db.AutoMigrate(&Book{}); err != nil {
		log.Fatal(err)
	}

	server := &http.Server{Addr: ":" + env("PORT", "3000"), Handler: newRouter(db, []byte(secret), limit).Handler()}
	go func() {
		if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
			log.Fatal(err)
		}
	}()

	stopped, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	<-stopped.Done()
	// Finishes the requests under way first.
	if err := server.Shutdown(context.Background()); err != nil {
		log.Fatal(err)
	}
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
