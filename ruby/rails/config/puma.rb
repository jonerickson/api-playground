# One process, because the rate limiter counts requests in its memory. Three threads is Rails' default.
threads 3, 3
port ENV.fetch("PORT", 3000)
