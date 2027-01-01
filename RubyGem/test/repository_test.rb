# frozen_string_literal: true
# rbs_inline: enabled

require_relative 'test_helper'

class RepositoryTest < TopicBranchTest
  def test_the_remote_names_the_repository
    assert_equal('me/tool', repository.slug)
    assert_equal([BRANCH, 'master'], [repository.branch, repository.default_branch])
  end

  def test_commits_and_changes_since_the_base
    commit({ 'version.txt' => "1.1\n" }, "Bump\n\nBecause")
    git('mv', 'gone.txt', 'moved.txt')
    commit({}, 'Move')
    start   = repository.merge_base(base: 'master', head: 'HEAD')
    commits = repository.commits(from: start, to: 'HEAD')
    changes = repository.changes(from: start, to: 'HEAD')

    assert_equal([['Bump', 'Because', ['version.txt']], ['Move', '', ['gone.txt', 'moved.txt']]], commits.map(&:to_a))
    assert_equal([%w[R gone.txt moved.txt], %w[M version.txt version.txt]],
                 changes.map { |change| [change.kind, change.old_path, change.path] })
    assert_equal(1, repository.line_count(commit: 'HEAD', path: 'version.txt'))
  end

  def test_only_a_pushed_branch_is_on_the_remote
    assert_nil(repository.pushed_commit(BRANCH))
    git('push', '--quiet', 'origin', BRANCH)

    assert_equal(repository.head_commit, repository.pushed_commit(BRANCH))
  end

  def test_an_unknown_base_is_an_error
    error = assert_raises(SpreenPr::Error) { repository.merge_base(base: 'nowhere', head: 'HEAD') }

    assert_includes(error.message, 'No common history with `nowhere`')
  end

  private

  # @rbs return: SpreenPr::Repository
  def repository
    SpreenPr::Repository.new(work)
  end
end
