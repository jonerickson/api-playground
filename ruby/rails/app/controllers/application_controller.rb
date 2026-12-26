class ApplicationController < ActionController::API
  class ApiError < StandardError
    attr_reader :status

    def initialize(message, status)
      super(message)
      @status = status
    end
  end

  # The last one that matches is used, so the most general comes first.
  rescue_from StandardError do |error|
    logger.error(error.full_message(highlight: false))
    fail_with "Something went wrong.", 500
  end
  rescue_from(ApiError) { |error| fail_with error.message, error.status }
  rescue_from ActiveRecord::RecordInvalid do |error|
    fail_with "The request validation failed.", 422, details: error.record.errors.to_hash
  end

  before_action :show_limit, :negotiate

  private

  def okay(data, status: 200)
    render json: { status: "okay", data: }, status:
  end

  def fail_with(message, status, **details)
    render json: { status: "error", message:, **details }, status:
  end

  def show_limit
    window = request.env.dig("rack.attack.throttle_data", "client")
    response.headers["x-ratelimit-limit"] = window[:limit].to_s
    response.headers["x-ratelimit-remaining"] = (window[:limit] - window[:count]).to_s
  end

  def negotiate
    accepted = request.get_header("HTTP_ACCEPT").presence || "*/*"
    accepted = accepted.split(",").map { |type| type.split(";").first.to_s.strip.downcase }
    if (accepted & %w[*/* application/* application/json]).empty?
      raise ApiError.new("This API only responds with application/json.", 406)
    end

    has_body = request.content_length.to_i.positive? || request.has_header?("HTTP_TRANSFER_ENCODING")
    if has_body && request.media_type != "application/json"
      raise ApiError.new("Request bodies must be application/json.", 415)
    end

    # No page's address ends in a slash, but Rails has already taken it off request.path.
    path = request.original_fullpath.split("?").first
    if path != "/" && path.end_with?("/")
      raise ApiError.new("The page could not be found.", 404)
    end
  end

  def authenticate
    token = request.authorization.to_s[/\ABearer (.+)\z/i, 1]
    claims, = JWT.decode(token, ENV.fetch("JWT_SECRET"), true, algorithm: "HS256", required_claims: [ "exp" ])
    @username = claims["sub"]
  rescue JWT::DecodeError
    raise ApiError.new("Unauthenticated.", 401)
  end
end
