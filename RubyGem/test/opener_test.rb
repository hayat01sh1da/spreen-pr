# frozen_string_literal: true
# rbs_inline: enabled

require_relative 'test_helper'

class OpenerTest < TopicBranchTest
  def setup
    super
    @client = FakeClient.new
    commit({ 'a' => "1\n" }, 'Add')
  end

  def test_the_branch_gives_the_title
    assert_equal(['[service] Improve Login', 'master'], [opener.title, opener.base])
    assert_predicate(opener, :changed?)
  end

  def test_only_a_pushed_branch_is_opened
    assert_raises(SpreenPr::Error) { opener.open(client:) }
    assert_empty(client.calls)
    git('push', '--quiet', 'origin', BRANCH)
    pull, ignored = opener.open(client:, assignees: %w[octocat a-bot])

    assert_equal([7, ['a-bot']], [pull['number'], ignored])
  end

  def test_the_open_pull_request_is_looked_up_by_branch
    assert_nil(opener.existing(client))
    assert_equal([[:get, 'repos/me/tool/pulls?state=open&head=me%3Ame%2Fissue-12%2Fservice%2Fimprove-login' \
                         '&base=master']], client.calls)
  end

  private

  attr_reader :client #: FakeClient

  # @rbs return: SpreenPr::PullRequest::Opener
  def opener
    SpreenPr::PullRequest::Opener.new(repository: SpreenPr::Repository.new(work))
  end
end
