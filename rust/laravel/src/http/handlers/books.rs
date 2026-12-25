use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::Sometimes;

use crate::envelope::{Okay, okay};
use crate::http::strict::Strict;
use crate::models::Book;

#[laravel::input(fills = Book)]
#[validate(anyone)]
pub struct StoreBook {
    #[validate(required, max_length(255))]
    title: String,
    #[validate(required, max_length(255))]
    author: String,
}

#[laravel::input(fills = Book)]
#[validate(anyone)]
pub struct UpdateBook {
    #[validate(required, max_length(255))]
    title: Sometimes<String>,
    #[validate(required, max_length(255))]
    author: Sometimes<String>,
}

pub async fn index() -> laravel::Result<Json<Okay<Vec<Book>>>> {
    Ok(okay(Book::query().order_by(Book::id.asc()).get().await?))
}

pub async fn show(book: Book) -> Json<Okay<Book>> {
    okay(book)
}

pub async fn store(Strict(form): Strict<StoreBook>) -> laravel::Result<(StatusCode, Json<Okay<Book>>)> {
    let book = create!(Book { ..form }).await?;

    Ok((StatusCode::CREATED, okay(book)))
}

pub async fn update(mut book: Book, Strict(form): Strict<UpdateBook>) -> laravel::Result<Json<Okay<Book>>> {
    update!(book { ..form }).await?;

    Ok(okay(book))
}

pub async fn destroy(book: Book) -> laravel::Result<StatusCode> {
    book.delete().await?;

    Ok(StatusCode::NO_CONTENT)
}
