import pytest
from conftest import FakeClient, Work

from spreen_pr.error import SpreenPrError
from spreen_pr.pull_request.opener import Opener
from spreen_pr.repository import Repository


@pytest.fixture
def opener(work: Work) -> Opener:
    work.commit({'a': '1\n'}, 'Add')
    return Opener(repository=Repository())


def test_the_branch_gives_the_title(opener: Opener) -> None:
    assert opener.title == '[service] Improve Login'
    assert opener.base == 'master'
    assert opener.changed


def test_only_a_pushed_branch_is_opened(work: Work, opener: Opener) -> None:
    client = FakeClient()
    with pytest.raises(SpreenPrError):
        opener.open(client=client, assignees=[])
    assert client.calls == []

    work.push()
    pull, ignored = opener.open(client=client, assignees=['octocat', 'a-bot'])
    assert (pull['number'], ignored) == (7, ['a-bot'])


def test_the_open_pull_request_is_looked_up_by_branch(opener: Opener) -> None:
    client = FakeClient()

    assert opener.existing(client) is None
    assert client.calls == [(
        'GET', 'repos/me/tool/pulls?state=open&head=me%3Ame%2Fissue-12%2F'
        'service%2Fimprove-login&base=master', None)]
