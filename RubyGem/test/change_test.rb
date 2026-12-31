# frozen_string_literal: true
# rbs_inline: enabled

require 'minitest/autorun'
require_relative '../lib/spreen_pr'

class ChangeTest < Minitest::Test
  # @rbs patch: String
  # @rbs kind: String
  # @rbs path: String
  # @rbs return: SpreenPr::PullRequest::Change
  def change(patch, kind: 'M', path: 'lib/a.rb')
    SpreenPr::PullRequest::Change.new(kind:, path:, old_path: path, patch:)
  end

  def test_the_file_headers_are_not_changed_lines
    subject = change("--- a/a\n+++ b/a\n@@ -1 +1 @@\n-old\n+new\n")

    assert_equal([['old'], ['new']], [subject.removed, subject.added])
  end

  def test_definitions_are_sorted_by_what_happened
    subject = change("@@ -1 +1 @@\n-def old\n-def same(a)\n+def same(b)\n+def fresh?\n+def _hidden\n")

    assert_equal({ 'Adds' => ['fresh?'], 'Changes' => ['same'], 'Removes' => ['old'] }, subject.definitions)
    assert_empty(change("@@ -1 +1 @@\n+def fresh\n", path: 'notes.txt').definitions)
  end

  def test_tests_and_binary_files_are_recognised
    assert_predicate(change('', path: 'test/a.rb'), :test?)
    refute_predicate(change(''), :test?)
    assert_predicate(change("Binary files a/a and b/a differ\n"), :binary?)
  end
end
