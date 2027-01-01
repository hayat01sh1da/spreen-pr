# frozen_string_literal: true
# rbs_inline: enabled

require 'minitest/autorun'
require_relative '../lib/spreen_pr'

class RowTest < Minitest::Test
  # @rbs kind: String
  # @rbs patch: String
  # @rbs old_path: String
  # @rbs return: Array[String]
  def cells(kind, patch, old_path: 'a.txt')
    change = SpreenPr::PullRequest::Change.new(kind:, path: 'a.txt', old_path:, patch:)
    SpreenPr::PullRequest::Row.new(change:, commits: [], sizes: ->(_) { [3, 4] }).cells
  end

  def test_new_and_removed_files
    assert_equal(['`a.txt`', '-', 'New file', '+1 / -0 lines'], cells('A', "@@ -0,0 +1 @@\n+x\n"))
    assert_equal(['`a.txt`', 'Existing file', 'Removed', '+0 / -1 lines'], cells('D', "@@ -1 +0,0 @@\n-x\n"))
  end

  def test_a_small_change_is_quoted_and_a_larger_one_measured
    assert_equal(['`a.txt`', '`1.0`', '`1.1`', '+1 / -1 lines'], cells('M', "@@ -1 +1 @@\n-1.0\n+1.1\n"))
    assert_equal(['`a.txt`', '3 lines', '4 lines', '+1 / -0 lines'], cells('M', "@@ -0,0 +1 @@\n+x\n"))
  end

  def test_a_rename_shows_both_paths
    assert_equal(['`a.txt`', '`b.txt`<br />3 lines', '`a.txt`<br />4 lines', '+0 / -0 lines'],
                 cells('R', '', old_path: 'b.txt'))
  end
end
