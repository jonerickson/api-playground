use laravel::http::{Next, Request, Response, middleware};

use crate::tokens;

/// The username that `authenticate` read from the request's token.
#[derive(Clone)]
pub struct Username(pub String);

/// Turns away clients that will not accept JSON, or that send anything else.
#[middleware]
pub async fn negotiate(request: Request, next: Next) -> laravel::Result<Response> {
    if !request.accepts(&["application/json"]) {
        laravel::abort!(406, "This API only responds with application/json.");
    }

    let length = request.header("content-length").is_some_and(|length| length != "0");
    let has_body = length || request.header("transfer-encoding").is_some();
    let media_type = request.header("content-type").and_then(|value| value.split(';').next());
    if has_body && !media_type.is_some_and(|sent| sent.trim().eq_ignore_ascii_case("application/json")) {
        laravel::abort!(415, "Request bodies must be application/json.");
    }

    // Laravel ignores a slash at the end, but no page's address has one.
    if request.path() != "/" && request.path().ends_with('/') {
        laravel::abort!(404);
    }

    Ok(next.run(request).await)
}

/// Only lets a request through when it carries a valid token.
#[middleware]
pub async fn authenticate(mut request: Request, next: Next) -> laravel::Result<Response> {
    let Some(username) = request.bearer_token().and_then(tokens::username) else {
        laravel::abort!(401, "Unauthenticated.");
    };
    request.extensions_mut().insert(Username(username));

    Ok(next.run(request).await)
}
