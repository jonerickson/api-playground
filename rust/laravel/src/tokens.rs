use std::time::{SystemTime, UNIX_EPOCH};

use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};

use crate::config::api::Api;

pub const LIFETIME_SECONDS: u64 = 3600;

#[derive(Serialize, Deserialize)]
struct Claims {
    sub: String,
    exp: u64,
}

pub fn issue(username: &str) -> laravel::Result<String> {
    let now = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
    let claims = Claims {
        sub: username.to_owned(),
        exp: now + LIFETIME_SECONDS,
    };

    Ok(encode(
        &Header::new(Algorithm::HS256),
        &claims,
        &EncodingKey::from_secret(&secret()),
    )?)
}

/// Who the token belongs to, when it's valid.
pub fn username(token: &str) -> Option<String> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.leeway = 0;

    decode::<Claims>(token, &DecodingKey::from_secret(&secret()), &validation)
        .ok()
        .map(|token| token.claims.sub)
}

fn secret() -> Vec<u8> {
    laravel::config().section::<Api>().jwt_secret.clone().into_bytes()
}
