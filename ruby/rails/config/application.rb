require_relative "boot"

require "rails"
require "active_record/railtie"
require "action_controller/railtie"

Bundler.require(*Rails.groups)

module Playground
  class Application < Rails::Application
    config.load_defaults 8.1
    config.api_only = true
    config.eager_load = Rails.env.production?
    config.secret_key_base = ENV.fetch("JWT_SECRET")

    # ApplicationController reads the Accept header, as Rails leaves the body out when it cannot.
    config.action_dispatch.ignore_accept_header = true

    config.logger = ActiveSupport::Logger.new($stdout)
    config.log_level = ENV["ACCESS_LOG"] == "off" ? :warn : :info
    config.active_record.dump_schema_after_migration = false
  end
end
