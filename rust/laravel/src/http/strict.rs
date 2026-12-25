use axum::body::{Body, to_bytes};
use axum::extract::{FromRequest, Request};
use axum::response::{IntoResponse, Response};
use laravel::prelude::*;
use laravel::validation::ValidatesRequest;
use serde::de::DeserializeOwned;
use serde_json::Value;

const LIMIT: usize = 2 * 1024 * 1024;

/// `Valid`, but refusing two bodies that Laravel reads as if fields were missing: an empty one, and
/// one whose text is not valid Unicode.
pub struct Strict<T>(pub T);

impl<S, T> FromRequest<S> for Strict<T>
where
    S: Send + Sync,
    T: DeserializeOwned + ValidatesRequest + Send,
{
    type Rejection = Response;

    async fn from_request(request: Request, state: &S) -> Result<Self, Response> {
        let request = readable(request).await.map_err(IntoResponse::into_response)?;

        Valid::from_request(request, state).await.map(|Valid(form)| Self(form))
    }
}

async fn readable(request: Request) -> laravel::Result<Request> {
    let (parts, body) = request.into_parts();
    let bytes = to_bytes(body, LIMIT).await?;
    if serde_json::from_slice::<Value>(&bytes).is_err() {
        laravel::abort!(400);
    }

    Ok(Request::from_parts(parts, Body::from(bytes)))
}
