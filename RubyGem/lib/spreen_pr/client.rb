# frozen_string_literal: true
# rbs_inline: enabled

require 'json'
require 'net/http'
require 'openssl'
require 'uri'

module SpreenPr
  # The part of the GitHub API a pull request needs. It follows no redirects,
  # so the token only ever reaches the API itself.
  class Client
    # @rbs token: String?
    # @rbs url: String
    # @rbs timeout: Integer
    # @rbs return: void
    def initialize(token: nil, url: ENV.fetch('GITHUB_API_URL', 'https://api.github.com'), timeout: 30)
      @token = [token, ENV.fetch('GH_TOKEN', nil), ENV.fetch('GITHUB_TOKEN', nil)].map(&:to_s).find do |value|
        !value.empty?
      end
      @url     = url
      @timeout = timeout
    end

    # @rbs path: String
    # @rbs return: untyped
    def get(path)
      call(Net::HTTP::Get, path)
    end

    # @rbs path: String
    # @rbs payload: Hash[Symbol, untyped]
    # @rbs return: untyped
    def post(path:, payload:)
      call(Net::HTTP::Post, path, payload)
    end

    # @rbs path: String
    # @rbs payload: Hash[Symbol, untyped]
    # @rbs return: untyped
    def patch(path:, payload:)
      call(Net::HTTP::Patch, path, payload)
    end

    private

    attr_reader :token #: String?
    attr_reader :url #: String
    attr_reader :timeout #: Integer

    # @rbs verb: untyped
    # @rbs path: String
    # @rbs payload: Hash[Symbol, untyped]?
    # @rbs return: untyped
    def call(verb, path, payload = nil)
      raise Error, 'Set GH_TOKEN or GITHUB_TOKEN to a token that may write pull requests' unless token

      uri      = URI.parse("#{url}/#{path}") #: untyped
      request  = verb.new(uri.request_uri, headers)
      request.body = JSON.generate(payload) if payload
      response = Net::HTTP.start(uri.host, uri.port, use_ssl: uri.scheme == 'https',
                                                     open_timeout: timeout, read_timeout: timeout) do |http|
        http.request(request)
      end
      parse(response)
    rescue SystemCallError, IOError, Timeout::Error, OpenSSL::SSL::SSLError, Socket::ResolutionError => e
      raise Error, "GitHub could not be reached: #{e.message}"
    end

    # @rbs return: Hash[String, String]
    def headers
      {
        'User-Agent' => 'spreen-pr',
        'Accept' => 'application/vnd.github+json',
        'Content-Type' => 'application/json',
        'Authorization' => "Bearer #{token}"
      }
    end

    # @rbs response: untyped
    # @rbs return: untyped
    def parse(response)
      body = JSON.parse(response.body.to_s.dup.force_encoding(Encoding::UTF_8).scrub)
      return body if response.is_a?(Net::HTTPSuccess)

      errors  = body['errors'] || [] #: Array[untyped]
      details = errors.map { |error| error.is_a?(Hash) ? error['message'] : error }
      raise Error, "GitHub answered #{response.code}: #{[body['message'], *details].compact.join(' - ')}"
    rescue JSON::ParserError
      raise Error, "GitHub answered #{response.code} without JSON"
    end
  end
end
