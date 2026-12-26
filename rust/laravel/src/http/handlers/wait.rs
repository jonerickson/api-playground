use laravel::config::Section;
use laravel::http::client;
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

use crate::config::api::Api;
use crate::envelope::{Okay, okay};

#[derive(Deserialize, Serialize)]
pub struct Answer {
    message: String,
}

pub async fn show(api: Section<Api>) -> laravel::Result<Json<Okay<Answer>>> {
    let Some(answer) = ask(&api.upstream_url).await else {
        laravel::abort!(502, "The slow service did not answer.");
    };

    Ok(okay(answer))
}

async fn ask(url: &str) -> Option<Answer> {
    let response = client::get(url).timeout(5.seconds()).await.ok()?;

    (response.status() == 200).then(|| response.json().ok())?
}
