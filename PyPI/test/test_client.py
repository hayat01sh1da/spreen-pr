import pytest

from spreen_pr.client import Client
from spreen_pr.error import SpreenPrError


def test_the_client_needs_a_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv('GH_TOKEN', raising=False)
    monkeypatch.delenv('GITHUB_TOKEN', raising=False)

    with pytest.raises(SpreenPrError, match='GH_TOKEN'):
        Client().get('user')


def test_an_unreachable_server_is_an_error() -> None:
    client = Client(token='unused', url='http://127.0.0.1:1')

    with pytest.raises(SpreenPrError, match='GitHub could not be reached'):
        client.get('user')
