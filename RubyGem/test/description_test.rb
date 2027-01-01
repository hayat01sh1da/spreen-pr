# frozen_string_literal: true
# rbs_inline: enabled

require_relative 'test_helper'

class DescriptionTest < TopicBranchTest
  def test_the_commits_say_why_and_the_diff_says_what
    commit({ 'version.txt' => "1.1\n" }, "Bump\n\nThe old one\nis outdated.\n\nCo-authored-by: A <a@example.invalid>")

    assert_includes(description, "**Improve Login**: 1 commit from `#{BRANCH}` into `master`.  \n\n" \
                                 "The old one is outdated.  \n")
    refute_includes(description, 'Co-authored-by')
    assert_includes(description, '|`version.txt` |`1.0` |`1.1` |+1 / -1 lines |')
  end

  def test_the_references_escape_the_file_names
    commit({ 'my [new]_file.txt' => "1\n" }, 'Add')

    assert_includes(description, '- [Issue #12](https://github.com/me/tool/issues/12)')
    assert_includes(description, "- [my \\[new\\]\\_file.txt](https://github.com/me/tool/blob/#{BRANCH}/")
  end

  def test_a_missing_reason_is_left_as_a_comment
    commit({ 'a' => "1\n" }, 'Add')

    assert_includes(description, SpreenPr::PullRequest::Description::NO_REASON)
  end

  private

  # @rbs return: String
  def description
    repository = SpreenPr::Repository.new(work)
    start      = repository.merge_base(base: 'master', head: 'HEAD')
    SpreenPr::PullRequest::Description.new(
      title: 'Improve Login', head: BRANCH, base: 'master', slug: 'me/tool',
      commits: repository.commits(from: start, to: 'HEAD'), changes: repository.changes(from: start, to: 'HEAD'),
      sizes: ->(_) { [1, 1] }
    ).render(SpreenPr::PullRequest::Template.load(repository:))
  end
end
