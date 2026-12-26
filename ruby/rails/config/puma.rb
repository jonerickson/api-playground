# One process unless there are more cores to use, because the rate limiter counts requests in its memory.
# Three threads is Rails' default.
threads 3, 3
port ENV.fetch("PORT", 3000)

cores = ENV.fetch("CORES", 1).to_i
workers cores if cores > 1
