# frozen_string_literal: true
# rbs_inline: enabled

require 'minitest/autorun'
require_relative '../lib/spreen_pr'

class ClientTest < Minitest::Test
  def test_the_client_needs_a_token
    environment = ENV.to_h
    %w[GH_TOKEN GITHUB_TOKEN].each { |name| ENV.delete(name) }
    error = assert_raises(SpreenPr::Error) { SpreenPr::Client.new.get('user') }

    assert_includes(error.message, 'GH_TOKEN')
  ensure
    ENV.replace(environment) if environment
  end

  def test_an_unreachable_server_is_an_error
    client = SpreenPr::Client.new(token: 'unused', url: 'http://127.0.0.1:1')
    error  = assert_raises(SpreenPr::Error) { client.get('user') }

    assert_includes(error.message, 'GitHub could not be reached')
  end
end
