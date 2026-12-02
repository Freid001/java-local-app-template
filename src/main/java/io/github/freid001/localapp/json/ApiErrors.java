package io.github.freid001.localapp.json;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * API errors the Spring way: a ProblemDetail (RFC 9457, application/problem+json), e.g.
 * {@code {"type":"about:blank","title":"Bad Request","status":400,"detail":"Invalid id: ../x","instance":"/api/..."}}.
 * Bad input anywhere in the app (an odd competition code or match id) is a 400; an outside API refusing or down a 503.
 */
@RestControllerAdvice(name = "localAppApiErrors")
public class ApiErrors {

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail badRequest(IllegalArgumentException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, String.valueOf(e.getMessage()));
    }

    /** An outside API refused or is down (e.g. "The Odds API answered 422: ..."): 503 with its message. */
    @ExceptionHandler(IllegalStateException.class)
    public ProblemDetail unavailable(IllegalStateException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, String.valueOf(e.getMessage()));
    }

    /** An error the code gave its own status and ProblemDetail (e.g. 422: "That key didn't work..."). */
    @ExceptionHandler(org.springframework.web.ErrorResponseException.class)
    public org.springframework.http.ResponseEntity<ProblemDetail> answered(org.springframework.web.ErrorResponseException e) {
        return org.springframework.http.ResponseEntity.status(e.getStatusCode()).body(e.getBody());
    }
}
