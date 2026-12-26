class ErrorsController < ApplicationController
  def not_found
    fail_with "The page could not be found.", 404
  end

  def method_not_allowed
    fail_with "The method is not allowed.", 405
  end
end
