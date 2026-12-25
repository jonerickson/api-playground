package playground;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Allows each client a number of requests a minute, counted in this process. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class RateLimitFilter extends OncePerRequestFilter {
    private static final long MINUTE = Duration.ofMinutes(1).toNanos();

    private final int limit;
    private final Map<String, Integer> counts = new HashMap<>();
    private long started = System.nanoTime();

    RateLimitFilter(@Value("${playground.rate-limit}") int limit) {
        if (limit < 1) throw new IllegalArgumentException("RATE_LIMIT must be a positive whole number");
        this.limit = limit;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        int used;
        long wait;
        synchronized (counts) {
            long now = System.nanoTime();
            if (now - started >= MINUTE) {
                counts.clear();
                started = now;
            }
            used = counts.merge(request.getRemoteAddr(), 1, Integer::sum);
            wait = MINUTE - (now - started);
        }

        response.setIntHeader("X-RateLimit-Limit", limit);
        response.setIntHeader("X-RateLimit-Remaining", Math.max(0, limit - used));
        if (used > limit) {
            response.setIntHeader(HttpHeaders.RETRY_AFTER, (int) Math.ceil(wait / 1e9));
            Envelope.sendError(response, HttpStatus.TOO_MANY_REQUESTS, "Too many requests.");
            return;
        }
        chain.doFilter(request, response);
    }
}
