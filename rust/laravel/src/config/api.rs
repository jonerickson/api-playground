use laravel::config::Section;

#[derive(Clone, Section)]
pub struct Api {
    /// What tokens are signed with.
    #[env("JWT_SECRET", required)]
    pub jwt_secret: String,

    /// How many requests each client may make in a minute.
    #[env("RATE_LIMIT", default = 100)]
    pub rate_limit: u32,

    /// The slow service that `GET /wait` asks.
    #[env("UPSTREAM_URL", required)]
    pub upstream_url: String,
}
