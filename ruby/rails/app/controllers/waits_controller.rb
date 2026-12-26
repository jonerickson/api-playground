require "net/http"

class WaitsController < ApplicationController
  SLOW_SERVICE = URI(ENV.fetch("UPSTREAM_URL", "http://upstream:3000"))

  before_action :authenticate

  def show
    okay({ message: ask_slow_service })
  end

  private

  def ask_slow_service
    options = { use_ssl: SLOW_SERVICE.scheme == "https", open_timeout: 5, read_timeout: 5, max_retries: 0 }
    response = Net::HTTP.start(SLOW_SERVICE.host, SLOW_SERVICE.port, options) { |http| http.get(SLOW_SERVICE.request_uri) }
    raise "Answered #{response.code}" unless response.code == "200"

    JSON.parse(response.body, symbolize_names: true) => { message: String => message }
    message
  rescue StandardError => error
    logger.warn("The slow service failed: #{error.message}")
    raise ApiError.new("The slow service did not answer.", 502)
  end
end
