# frozen_string_literal: true
# rbs_inline: enabled

require 'minitest/autorun'
require_relative '../lib/spreen_pr'

class MarkdownTest < Minitest::Test
  def test_a_table_has_one_line_per_row
    assert_equal("|A |B |\n|:-|:-|\n|1 |2 |\n", SpreenPr::Markdown.table(headings: %w[A B], rows: [%w[1 2]]))
  end

  def test_code_survives_backticks_and_pipes
    assert_equal('`a`', SpreenPr::Markdown.code(' a '))
    assert_equal('``a`b``', SpreenPr::Markdown.code('a`b'))
    assert_equal('<code>a&#92;&#124;b</code>', SpreenPr::Markdown.code('a\|b'))
  end

  def test_plain_text_has_no_html_and_no_mentions
    assert_equal('&lt;b> a\\\\&#124;b `@me` @<!-- -->you', SpreenPr::Markdown.plain('<b> a\|b `@me` @you'))
  end

  def test_prose_has_one_sentence_per_line
    assert_equal("One.  \nTwo e.g. this.  \n", SpreenPr::Markdown.prose("One.   Two\ne.g. this."))
  end

  def test_long_runs_of_spaces_are_quick
    assert_equal("a b  \n", SpreenPr::Markdown.prose("a#{' ' * 50_000}b"))
  end

  def test_plural
    assert_equal(['1 line', '2 lines'], [1, 2].map { |count| SpreenPr::Markdown.plural(count:, noun: 'line') })
  end
end
