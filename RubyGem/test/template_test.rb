# frozen_string_literal: true
# rbs_inline: enabled

require_relative 'test_helper'

class TemplateTest < TopicBranchTest
  CONTENTS = { overview: "O\n", changes: "C\n", summary: "S\n", references: "R\n" }.freeze #: Hash[Symbol, String]

  def test_known_sections_are_filled_and_the_rest_is_kept
    template = "Hello\n\n## Summary\n\n<!-- example\n## Not a heading\n-->\n\n## Checklist\n\n- [ ] Tested\n"

    assert_equal("Hello\n\n## Summary\n\nS\n\n## Checklist\n\n- [ ] Tested\n",
                 SpreenPr::PullRequest::Template.new(template).fill(CONTENTS))
  end

  def test_the_template_of_the_repository_comes_first
    repository = SpreenPr::Repository.new(work)

    assert_includes(SpreenPr::PullRequest::Template.load(repository:).fill(CONTENTS), "## 1. Overview\n\nO\n")
    commit({ '.github/PULL_REQUEST_TEMPLATE.md' => "## Links\n" }, 'Add')

    assert_equal("## Links\n\nR\n", SpreenPr::PullRequest::Template.load(repository:).fill(CONTENTS))
  end

  def test_a_missing_template_is_an_error
    error = assert_raises(SpreenPr::Error) do
      SpreenPr::PullRequest::Template.load(repository: SpreenPr::Repository.new(work), path: 'nowhere.md')
    end

    assert_equal('Template `nowhere.md` does not exist', error.message)
  end
end
