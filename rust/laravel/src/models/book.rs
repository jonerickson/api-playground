use laravel::model::model;

#[model]
pub struct Book {
    pub id: i64,
    pub title: String,
    pub author: String,
}
