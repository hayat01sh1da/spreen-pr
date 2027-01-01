# frozen_string_literal: true
# rbs_inline: enabled

require_relative 'test_helper'

class PullRequestTest < TopicBranchTest
  def test_the_description_follows_the_diff_and_the_commits
    FileUtils.rm(File.join(work, 'gone.txt'))
    commit({ 'version.txt' => "1.1\n" }, "Bump the version\n\nThe old one\nis outdated. Users | asked @octocat.\n\n" \
                                         'Co-authored-by: Someone <a@example.invalid>')
    commit({ 'lib/login.rb' => "def fresh?\nend\n\ndef more\nend\n", 'test/login_test.rb' => "1\n2\n3\n" }, 'Add more')
    out, = pr_open('--dry-run')

    assert_includes(out, "Title: [service] Improve Login\n")
    assert_includes(out, "**Improve Login**: 2 commits from `#{BRANCH}` into `master`.  \n\n" \
                         "The old one is outdated.  \nUsers &#124; asked @<!-- -->octocat.  \n")
    refute_includes(out, 'Co-authored-by')
    assert_includes(out, '|`version.txt` |`1.0` |`1.1` |Bump the version<br />+1 / -1 lines |')
    assert_includes(out, '|`gone.txt` |Existing file |Removed |')
    assert_includes(out, 'Adds `fresh?`, `more`<br />Removes `old`<br />Add more<br />+4 / -1 lines |')
    assert_includes(out, '- 4 files changed (1 added, 1 removed, 2 modified), +8 / -3 lines')
  end

  def test_the_references_link_the_issue_and_the_remaining_files
    FileUtils.rm(File.join(work, 'gone.txt'))
    commit({ 'my file.txt' => "1\n" }, 'Add')
    out, = pr_open('--dry-run')

    assert_includes(out, '- [Issue #12](https://github.com/me/tool/issues/12)')
    assert_includes(out, "(https://github.com/me/tool/blob/#{BRANCH}/my%20file.txt)")
    refute_includes(out, '/gone.txt)')
    assert_includes(out, SpreenPr::PullRequest::Description::NO_REASON)
  end

  def test_pipes_and_backslashes_do_not_break_the_table
    commit({ 'version.txt' => "a\\|b\n" }, 'Allow a\|b and `c|d`')
    out, = pr_open('--dry-run')

    assert_includes(out, '|`version.txt` |`1.0` |<code>a&#92;&#124;b</code> |+1 / -1 lines |')
    assert_includes(out, "- Allow a\\\\&#124;b and <code>c&#124;d</code>\n")
  end

  def test_a_rename_shows_both_paths
    git('mv', 'gone.txt', 'moved.txt')
    commit({}, 'Move')
    out, = pr_open('--dry-run')

    assert_includes(out, '|`moved.txt` |`gone.txt`<br />1 line |`moved.txt`<br />1 line |+0 / -0 lines |')
  end

  def test_private_names_are_left_out
    commit({ 'app.py' => "class Client:\n    def _hidden(self):\n        pass\n" }, 'Add')

    assert_includes(pr_open('--dry-run').first, '|Adds `Client`<br />+3 / -0 lines |')
  end

  def test_only_known_sections_of_the_template_are_filled
    template = "Hello\n\n## Summary\n\n<!-- example\n## Not a heading\n-->\n\n## Checklist\n\n- [ ] Tested\n"
    commit({ '.github/PULL_REQUEST_TEMPLATE.md' => template }, 'Add')
    out, = pr_open('--dry-run')

    assert_includes(out, "Hello\n\n## Summary\n\n- Add\n")
    refute_includes(out, 'Not a heading')
    assert_includes(out, "## Checklist\n\n- [ ] Tested\n")
    refute_includes(out, 'Overview')
  end

  def test_opening_assigns_the_author
    commit({ 'a' => "1\n" }, 'Add')
    git('push', '--quiet', 'origin', BRANCH)
    output = File.join(root, 'output')
    ENV['GITHUB_OUTPUT'] = output
    out, = pr_open

    assert_equal("Opened https://github.com/me/tool/pull/7\n", out)
    assert_equal({ title: '[service] Improve Login', head: BRANCH, base: 'master', draft: false },
                 client.calls[1].last.except(:body))
    assert_equal([:post, 'repos/me/tool/issues/7/assignees', { assignees: ['octocat'] }], client.calls[2])
    assert_includes(File.read(output), "created=true\nnumber=7\n")
  end

  def test_an_ignored_assignee_is_reported
    commit({ 'a' => "1\n" }, 'Add')
    git('push', '--quiet', 'origin', BRANCH)
    _, err, status = pr_open('--assignee', 'octocat', '--assignee', 'a-bot')

    assert_equal("Could not assign a-bot\n", err)
    assert_equal(0, status)
  end

  def test_an_unpushed_branch_is_not_opened
    commit({ 'a' => "1\n" }, 'Add')
    _, err, status = pr_open

    assert_equal(1, status)
    assert_includes(err, "git push -u origin #{BRANCH}")
    assert_equal([:get], client.calls.map(&:first))
  end

  def test_an_open_pull_request_is_only_changed_on_request
    commit({ 'a' => "1\n" }, 'Add')
    git('push', '--quiet', 'origin', BRANCH)
    @client = FakeClient.new(open_pulls: [{ 'number' => 3, 'html_url' => 'URL', 'title' => 'T' }])

    assert_equal("Already open: URL\n", pr_open.first)
    assert_equal([:get], client.calls.map(&:first))
    assert_equal("Updated the description of URL\n", pr_open('--update').first)
    assert_equal([:body], client.calls.last.last.keys)
  end

  def test_a_branch_without_changes_opens_nothing
    out, _, status = pr_open

    assert_equal(0, status)
    assert_includes(out, 'has no changes against `master`')
    assert_empty(client.calls)
  end

  def test_the_base_branch_is_rejected
    git('switch', '--quiet', 'master')
    _, err, status = pr_open

    assert_equal(1, status)
    assert_includes(err, '`master` is the base branch')
  end

  def test_a_branch_name_without_a_title_needs_one
    git('switch', '--quiet', '--create', 'quick')
    commit({ 'a' => "1\n" }, 'Add')

    assert_includes(pr_open('--dry-run')[1], 'does not match the expected')
    assert_includes(pr_open('--dry-run', '--title', 'Quick Fix').first, "Title: Quick Fix\n")
  end

  private

  def client
    @client ||= FakeClient.new
  end

  # @rbs *argv: String
  # @rbs return: untyped
  def pr_open(*argv)
    status = nil
    out, err = capture_io { status = SpreenPr::PullRequest::CLI.start(argv:, client:) }
    [out, err, status]
  end
end
