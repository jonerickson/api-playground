class SessionsController < ApplicationController
  include ActionController::HttpAuthentication::Basic::ControllerMethods

  LIFETIME = 1.hour

  before_action :authenticate, only: :show

  def about
    okay({ message: "Okay", language: "Ruby", framework: "Rails", packages: [ "Active Record", "jwt", "Rack::Attack" ] })
  end

  def create
    username = authenticate_with_http_basic { |name, password| name if [ name, password ] == %w[test test] }
    raise ApiError.new("Bad username or password.", 401) unless username

    claims = { sub: username, exp: LIFETIME.from_now.to_i }
    okay({ access_token: JWT.encode(claims, ENV.fetch("JWT_SECRET"), "HS256"), type: "bearer", expires_in: LIFETIME.to_i })
  end

  def show
    okay({ logged_in_as: @username })
  end
end
