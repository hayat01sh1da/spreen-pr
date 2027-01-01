import pytest
from conftest import Work

from spreen_pr.error import SpreenPrError
from spreen_pr.pull_request.template import Template
from spreen_pr.repository import Repository

CONTENTS = {'overview': 'O\n', 'changes': 'C\n', 'summary': 'S\n',
            'references': 'R\n'}


def test_known_sections_are_filled_and_the_rest_is_kept() -> None:
    template = ('Hello\n\n## Summary\n\n<!-- example\n## Not a heading\n-->'
                '\n\n## Checklist\n\n- [ ] Tested\n')

    assert Template(template).fill(CONTENTS) == \
        'Hello\n\n## Summary\n\nS\n\n## Checklist\n\n- [ ] Tested\n'


def test_the_template_of_the_repository_comes_first(work: Work) -> None:
    assert '## 1. Overview\n\nO\n' in \
        Template.load(repository=Repository()).fill(CONTENTS)

    work.commit({'.github/PULL_REQUEST_TEMPLATE.md': '## Links\n'}, 'Add')
    assert Template.load(
        repository=Repository()).fill(CONTENTS) == '## Links\n\nR\n'


def test_a_missing_template_is_an_error(work: Work) -> None:
    with pytest.raises(SpreenPrError) as error:
        Template.load(repository=Repository(), path='nowhere.md')

    assert str(error.value) == 'Template `nowhere.md` does not exist'
