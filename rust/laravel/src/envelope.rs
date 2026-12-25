//! The shape that every response from the playground's APIs shares.

use laravel::errors;
use laravel::prelude::*;
use laravel::validation::InvalidInput;
use serde::Serialize;
use serde_json::json;

#[derive(Serialize)]
pub struct Okay<T> {
    status: &'static str,
    data: T,
}

pub fn okay<T>(data: T) -> Json<Okay<T>> {
    Json(Okay { status: "okay", data })
}

/// Rewrites the response Laravel made for an error, keeping its status and headers.
pub fn error(response: Response, error: &laravel::Error, request: &Request) -> Response {
    let mut body = json!({ "status": "error" });

    if let Some(invalid) = error.downcast_ref::<InvalidInput>() {
        body["message"] = json!("The request validation failed.");
        body["details"] = json!(invalid);
    } else {
        body["message"] = match response.status().as_u16() {
            400 => json!("The request body is not valid JSON."),
            404 if names_a_book(request.path()) => json!("The book could not be found."),
            404 => json!("The page could not be found."),
            405 => json!("The method is not allowed."),
            429 => json!("Too many requests."),
            500 => json!("Something went wrong."),
            _ => json!(errors::public_message(error)),
        };
    }

    response.with_body(Json(body))
}

fn names_a_book(path: &str) -> bool {
    path.strip_prefix("/books/")
        .is_some_and(|id| !id.is_empty() && !id.contains('/'))
}
