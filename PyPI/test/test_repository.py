import pytest
from conftest import BRANCH, Work

from spreen_pr.error import SpreenPrError
from spreen_pr.repository import Repository


def test_the_remote_names_the_repository(work: Work) -> None:
    repository = Repository()

    assert repository.slug() == 'me/tool'
    assert repository.branch() == BRANCH
    assert repository.default_branch() == 'master'


def test_commits_and_changes_since_the_base(work: Work) -> None:
    work.commit({'version.txt': '1.1\n'}, 'Bump\n\nBecause')
    work.git('mv', 'gone.txt', 'moved.txt')
    work.commit({}, 'Move')
    repository = Repository()
    start = repository.merge_base(base='master', head='HEAD')

    assert [(commit.subject, commit.body, commit.files)
            for commit in repository.commits(start=start, end='HEAD')] == [
        ('Bump', 'Because', ['version.txt']),
        ('Move', '', ['gone.txt', 'moved.txt'])]
    assert [(change.kind, change.old_path, change.path)
            for change in repository.changes(start=start, end='HEAD')] == [
        ('R', 'gone.txt', 'moved.txt'), ('M', 'version.txt', 'version.txt')]
    assert repository.line_count(commit='HEAD', path='version.txt') == 1


def test_only_a_pushed_branch_is_on_the_remote(work: Work) -> None:
    repository = Repository()

    assert repository.pushed_commit(BRANCH) is None
    work.push()
    assert repository.pushed_commit(BRANCH) == repository.head_commit()


def test_an_unknown_base_is_an_error(work: Work) -> None:
    with pytest.raises(SpreenPrError,
                       match='No common history with `nowhere`'):
        Repository().merge_base(base='nowhere', head='HEAD')
