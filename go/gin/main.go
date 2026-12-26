package main

import (
	"log"
	"os"
	"strconv"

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

	log.Fatal(newRouter(db, []byte(secret), limit).Run(":" + env("PORT", "3000")))
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
