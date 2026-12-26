# Rails would read the body before the controller runs, and report a bad one before a missing book.
# BooksController reads it instead.
ActionDispatch::Request.parameter_parsers = {}
