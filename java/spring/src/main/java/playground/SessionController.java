package playground;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SessionController {
    private static final Duration TOKEN_LIFETIME = Duration.ofHours(1);
    private static final String CREDENTIALS = HttpHeaders.encodeBasicAuth("test", "test", StandardCharsets.UTF_8);

    private final JwtEncoder tokens;

    SessionController(JwtEncoder tokens) {
        this.tokens = tokens;
    }

    @GetMapping("/")
    Envelope about() {
        return Envelope.okay(Map.of(
                "message", "Okay",
                "language", "Java",
                "framework", "Spring Boot",
                "packages", List.of("Spring Data JPA", "Spring Security")));
    }

    @PostMapping("/login")
    ResponseEntity<Envelope> login(@RequestHeader(name = HttpHeaders.AUTHORIZATION, required = false) String credentials) {
        String[] parts = credentials == null ? new String[0] : credentials.split(" ", 2);
        if (parts.length != 2 || !parts[0].equalsIgnoreCase("Basic") || !parts[1].equals(CREDENTIALS)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Envelope.error("Bad username or password."));
        }

        JwtClaimsSet claims = JwtClaimsSet.builder().subject("test").expiresAt(Instant.now().plus(TOKEN_LIFETIME)).build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = tokens.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return ResponseEntity.ok(Envelope.okay(
                Map.of("access_token", token, "type", "bearer", "expires_in", TOKEN_LIFETIME.toSeconds())));
    }

    @GetMapping("/me")
    Envelope me(@AuthenticationPrincipal Jwt token) {
        return Envelope.okay(Map.of("logged_in_as", token.getSubject()));
    }
}
