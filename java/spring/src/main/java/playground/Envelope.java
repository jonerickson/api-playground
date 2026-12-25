package playground;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import tools.jackson.databind.json.JsonMapper;

/** The shape of every response. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Envelope(String status, Object data, String message, Map<String, List<String>> details) {
    private static final JsonMapper JSON = new JsonMapper();

    static Envelope okay(Object data) {
        return new Envelope("okay", data, null, null);
    }

    static Envelope error(String message) {
        return new Envelope("error", null, message, null);
    }

    static Envelope invalid(Map<String, List<String>> details) {
        return new Envelope("error", null, "The request validation failed.", details);
    }

    /** Answers from a filter, where Spring MVC does not write the response. */
    static void sendError(HttpServletResponse response, HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        JSON.writeValue(response.getOutputStream(), error(message));
    }
}
