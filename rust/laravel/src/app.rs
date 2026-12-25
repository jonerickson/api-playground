use laravel::Application;
use laravel::foundation::ApplicationBuilder;
use laravel::http::middleware::Throttle;

use crate::config::api::Api;
use crate::http::middleware::negotiate;
use crate::{envelope, routes};

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_routing(|routing, _| {
            routing.api(routes::api::routes).api_prefix("/");
        })
        .with_middleware(|middleware, config| {
            middleware
                .trust_hosts(["localhost", "127.0.0.1", "rust-laravel"])
                .append(Throttle::per_minute(config.section::<Api>().rate_limit))
                .append(negotiate);
        })
        .with_errors(|errors, _| {
            errors.respond(envelope::error);
        })
}
