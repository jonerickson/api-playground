use laravel::http::Streamed;
use laravel::stream::stream;
use serde::Serialize;

#[derive(Serialize)]
struct Line {
    id: u32,
    title: String,
    author: String,
}

pub async fn show() -> Streamed {
    Streamed::new(stream! {
        for n in 1..=1000 {
            let book = Line { id: n, title: format!("Book {n}"), author: format!("Author {n}") };
            yield serde_json::to_string(&book).expect("a book is always valid JSON") + "\n";
            // The server flushes when it finds nothing more to send, so this sends each book on its own.
            tokio::task::yield_now().await;
        }
    })
    .content_type("application/x-ndjson")
}
