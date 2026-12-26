class BooksController < ApplicationController
  before_action :authenticate
  before_action :find_book, only: %i[show update destroy]

  def index
    okay Book.order(:id)
  end

  def show
    okay @book
  end

  def create
    okay Book.create!(book_params), status: 201
  end

  def update
    @book.update!(book_params)
    okay @book
  end

  def destroy
    @book.destroy!
    head :no_content
  end

  private

  def find_book
    id = params[:id]
    @book = Book.find_by(id:) if id.match?(/\A\d+\z/)
    raise ApiError.new("The book could not be found.", 404) unless @book
  end

  def book_params
    input = JSON.parse(request.raw_post.force_encoding(Encoding::UTF_8))
    # Ruby reads text that is not valid Unicode, but cannot write it.
    JSON.generate(input)
    input.is_a?(Hash) ? input.slice("title", "author") : {}
  rescue JSON::JSONError, EncodingError
    raise ApiError.new("The request body is not valid JSON.", 400)
  end
end
