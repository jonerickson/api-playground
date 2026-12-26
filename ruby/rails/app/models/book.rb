class Book < ApplicationRecord
  # String#strip leaves some of what Unicode calls a space, such as the no-break space.
  normalizes :title, :author, with: ->(text) { text.gsub(/\A[[:space:]]+|[[:space:]]+\z/, "") }

  validates :title, :author, presence: true, length: { maximum: 255 }
  # Active Record would turn a number into text.
  validates_each :title, :author do |book, name|
    value = book.read_attribute_before_type_cast(name)
    book.errors.add(name, "must be text") unless value.nil? || value.is_a?(String)
  end

  def as_json(*)
    { id:, title:, author: }
  end
end
