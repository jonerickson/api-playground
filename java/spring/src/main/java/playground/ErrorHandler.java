package playground;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.NoHandlerFoundException;

@RestControllerAdvice
class ErrorHandler {
    private static final Logger LOG = LoggerFactory.getLogger(ErrorHandler.class);

    /** An ID that is not a number, or is too large for one, cannot belong to a book. */
    @ExceptionHandler({BookController.BookNotFound.class, MethodArgumentTypeMismatchException.class})
    @ResponseStatus(HttpStatus.NOT_FOUND)
    Envelope bookNotFound() {
        return Envelope.error("The book could not be found.");
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    Envelope pageNotFound() {
        return Envelope.error("The page could not be found.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    @ResponseStatus(HttpStatus.METHOD_NOT_ALLOWED)
    Envelope methodNotAllowed() {
        return Envelope.error("The method is not allowed.");
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.UNPROCESSABLE_CONTENT)
    Envelope invalid(BookController.InvalidBook exception) {
        return Envelope.invalid(exception.details);
    }

    @ExceptionHandler(BookController.UnreadableBody.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Envelope unreadable() {
        return Envelope.error("The request body is not valid JSON.");
    }

    @ExceptionHandler(WorkController.NoAnswer.class)
    @ResponseStatus(HttpStatus.BAD_GATEWAY)
    Envelope noAnswer() {
        return Envelope.error("The slow service did not answer.");
    }

    /** The client left before the whole answer was sent, so there is nobody to tell. */
    @ExceptionHandler(AsyncRequestNotUsableException.class)
    void clientLeft() {}

    @ExceptionHandler
    @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
    Envelope unexpected(Exception exception) {
        LOG.error("Unexpected error", exception);
        return Envelope.error("Something went wrong.");
    }
}
