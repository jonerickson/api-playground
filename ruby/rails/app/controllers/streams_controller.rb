class StreamsController < ApplicationController
  before_action :authenticate

  def show
    response.content_type = "application/x-ndjson"
    self.response_body = Enumerator.new do |lines|
      # Puma has Linux gather small writes into larger ones, which would hold lines back.
      request.env["puma.socket"].setsockopt(:TCP, :CORK, false)

      1.upto(1000) do |n|
        lines << "#{{ id: n, title: "Book #{n}", author: "Author #{n}" }.to_json}\n"
      end
    end
  end
end
