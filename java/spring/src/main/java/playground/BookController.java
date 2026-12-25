package playground;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Consumer;
import java.util.regex.Pattern;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@RestController
@RequestMapping("/books")
class BookController {
    /** Everything that Unicode calls a space. String.strip leaves some of them, such as the no-break space. */
    private static final Pattern OUTER_SPACE = Pattern.compile("^\\p{IsWhite_Space}+|\\p{IsWhite_Space}+$");

    private final BookRepository books;
    private final JsonMapper json;

    BookController(BookRepository books, JsonMapper json) {
        this.books = books;
        this.json = json;
    }

    @GetMapping
    Envelope index() {
        return Envelope.okay(books.findAll(Sort.by("id")));
    }

    @GetMapping("/{id}")
    Envelope show(@PathVariable long id) {
        return Envelope.okay(find(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Envelope store(@RequestBody(required = false) byte[] body) {
        Book book = new Book();
        fill(book, read(body), true);
        return Envelope.okay(books.save(book));
    }

    @PutMapping("/{id}")
    Envelope update(@PathVariable long id, @RequestBody(required = false) byte[] body) {
        Book book = find(id);
        fill(book, read(body), false);
        return Envelope.okay(books.save(book));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void destroy(@PathVariable long id) {
        books.delete(find(id));
    }

    private Book find(long id) {
        return books.findById(id).orElseThrow(BookNotFound::new);
    }

    /** Read here, not by Spring, so that a missing book is reported before a bad body. */
    private JsonNode read(byte[] body) {
        try {
            JsonNode input = json.readTree(body == null ? new byte[0] : body);
            if (input.isMissingNode()) throw new UnreadableBody();
            return input;
        } catch (JacksonException e) {
            throw new UnreadableBody();
        }
    }

    /** Copies the request's fields onto the book. Fields left out are only an error when all of them are required. */
    private static void fill(Book book, JsonNode input, boolean required) {
        Map<String, List<String>> details = new TreeMap<>();
        fill("title", book::setTitle, input, required, details);
        fill("author", book::setAuthor, input, required, details);
        if (!details.isEmpty()) throw new InvalidBook(details);
    }

    private static void fill(
            String name, Consumer<String> set, JsonNode input, boolean required, Map<String, List<String>> details) {
        if (!required && !input.has(name)) return;

        JsonNode value = input.path(name);
        if (value.isString() && !StandardCharsets.UTF_8.newEncoder().canEncode(value.stringValue())) {
            throw new UnreadableBody();
        }
        String text = value.isString() ? OUTER_SPACE.matcher(value.stringValue()).replaceAll("") : "";
        if (text.isEmpty()) {
            details.put(name, List.of("This field is required and must be text."));
        } else if (text.codePointCount(0, text.length()) > 255) {
            details.put(name, List.of("This field must be 255 characters or fewer."));
        } else {
            set.accept(text);
        }
    }

    static class UnreadableBody extends RuntimeException {}

    static class BookNotFound extends RuntimeException {}

    static class InvalidBook extends RuntimeException {
        final transient Map<String, List<String>> details;

        InvalidBook(Map<String, List<String>> details) {
            this.details = details;
        }
    }
}
