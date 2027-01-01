from conftest import BRANCH, Work

from spreen_pr.pull_request.description import NO_REASON, Description
from spreen_pr.pull_request.template import Template
from spreen_pr.repository import Repository


def description() -> str:
    repository = Repository()
    start = repository.merge_base(base='master', head='HEAD')
    return Description(
        title='Improve Login', head=BRANCH, base='master', slug='me/tool',
        commits=repository.commits(start=start, end='HEAD'),
        changes=repository.changes(start=start, end='HEAD'),
        sizes=lambda _: (1, 1)).render(Template.load(repository=repository))


def test_the_commits_say_why_and_the_diff_says_what(work: Work) -> None:
    work.commit({'version.txt': '1.1\n'},
                'Bump\n\nThe old one\nis outdated.\n\n'
                'Co-authored-by: A <a@example.invalid>')

    assert (f'**Improve Login**: 1 commit from `{BRANCH}` into `master`.  \n'
            '\nThe old one is outdated.  \n') in description()
    assert 'Co-authored-by' not in description()
    assert '|`version.txt` |`1.0` |`1.1` |+1 / -1 lines |' in description()


def test_the_references_escape_the_file_names(work: Work) -> None:
    work.commit({'my [new]_file.txt': '1\n'}, 'Add')

    assert ('- [Issue #12](https://github.com/me/tool/issues/12)'
            in description())
    assert ('- [my \\[new\\]\\_file.txt]'
            f'(https://github.com/me/tool/blob/{BRANCH}/') in description()


def test_a_missing_reason_is_left_as_a_comment(work: Work) -> None:
    work.commit({'a': '1\n'}, 'Add')

    assert NO_REASON in description()
