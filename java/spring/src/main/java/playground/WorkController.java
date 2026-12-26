package playground;

import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Work other than reading and writing books: waiting, calculating and streaming. */
@RestController
class WorkController {
    private static final int BELOW = 100_000;
    private static final int STREAMED = 1_000;

    private final RestClient upstream;
    private final JsonMapper json;

    WorkController(RestClient.Builder clients, @Value("${playground.upstream-url}") String url, JsonMapper json) {
        this.upstream = clients.baseUrl(url).build();
        this.json = json;
    }

    @GetMapping("/wait")
    Envelope ask() {
        ResponseEntity<JsonNode> answer;
        try {
            answer = upstream.get().retrieve().toEntity(JsonNode.class);
        } catch (RestClientException e) {
            throw new NoAnswer();
        }
        JsonNode body = answer.getBody();
        if (answer.getStatusCode() != HttpStatus.OK || body == null || !body.path("message").isString()) {
            throw new NoAnswer();
        }
        return Envelope.okay(Map.of("message", body.path("message").stringValue()));
    }

    @GetMapping("/primes")
    Envelope primes() {
        boolean[] marked = new boolean[BELOW];
        for (int i = 2; i * i < BELOW; i++) {
            if (!marked[i]) {
                for (int j = i * i; j < BELOW; j += i) marked[j] = true;
            }
        }
        int count = 0;
        for (int i = 2; i < BELOW; i++) {
            if (!marked[i]) count++;
        }
        return Envelope.okay(new Primes(BELOW, count));
    }

    @GetMapping("/stream")
    ResponseEntity<StreamingResponseBody> stream(HttpServletResponse response) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_NDJSON).body(output -> {
            for (int n = 1; n <= STREAMED; n++) {
                String line = json.writeValueAsString(new Line(n, "Book " + n, "Author " + n)) + "\n";
                output.write(line.getBytes(StandardCharsets.UTF_8));
                // Not output.flush(), which Spring ignores.
                response.flushBuffer();
            }
        });
    }

    record Primes(int below, int count) {}

    record Line(int id, String title, String author) {}

    static class NoAnswer extends RuntimeException {}
}
