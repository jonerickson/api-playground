use laravel::prelude::*;
use serde_json::{Value, json};

use crate::envelope::{Okay, okay};
use crate::http::handlers::{books, primes, sessions, stream, wait};
use crate::http::middleware::authenticate;

pub fn routes(route: &mut Router) {
    route.get("/", about);
    route.post("/login", sessions::store);

    route.middleware(authenticate).group(|route| {
        route.get("/me", sessions::show);
        route.get("/books", books::index);
        route.post("/books", books::store);
        route.get("/books/{book}", books::show);
        route.put("/books/{book}", books::update);
        route.delete("/books/{book}", books::destroy);
        route.get("/wait", wait::show);
        route.get("/primes", primes::show);
        route.get("/stream", stream::show);
    });
}

async fn about() -> Json<Okay<Value>> {
    okay(json!({
        "message": "Okay",
        "language": "Rust",
        "framework": "Laravel",
        "packages": ["jsonwebtoken"],
    }))
}
