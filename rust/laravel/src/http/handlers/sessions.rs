use axum::Extension;
use base64::prelude::{BASE64_STANDARD, Engine};
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::envelope::{Okay, okay};
use crate::http::middleware::Username;
use crate::tokens;

pub async fn store(request: Request) -> laravel::Result<Json<Okay<Value>>> {
    if credentials(&request).as_deref() != Some(b"test:test") {
        laravel::abort!(401, "Bad username or password.");
    }

    Ok(okay(json!({
        "access_token": tokens::issue("test")?,
        "type": "bearer",
        "expires_in": tokens::LIFETIME_SECONDS,
    })))
}

pub async fn show(Extension(Username(username)): Extension<Username>) -> Json<Okay<Value>> {
    okay(json!({ "logged_in_as": username }))
}

fn credentials(request: &Request) -> Option<Vec<u8>> {
    let (scheme, encoded) = request.header("authorization")?.split_once(' ')?;

    scheme
        .eq_ignore_ascii_case("basic")
        .then(|| BASE64_STANDARD.decode(encoded).ok())?
}
