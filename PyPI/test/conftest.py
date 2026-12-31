import os
import re
import shutil
import subprocess
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from spreen_pr.client import Client

BRANCH = 'me/issue-12/service/improve-login'


@pytest.fixture(autouse=True)
def __cleanup_caches__() -> Iterator[None]:
    yield
    cache_dir = re.compile(r'^(?:__pycache__|\.pytest_cache|\.mypy_cache)$')
    for root, dirs, _ in os.walk('.'):
        for name in list(dirs):
            if cache_dir.match(name):
                shutil.rmtree(os.path.join(root, name), ignore_errors=True)
                dirs.remove(name)


class FakeClient(Client):
    """Answers like the GitHub API and remembers what it was asked."""

    def __init__(self, open_pulls: list[Any] | None = None) -> None:
        super().__init__(token='unused')
        self.open_pulls = open_pulls or []
        self.calls: list[tuple[str, str, Any]] = []

    def _call(self, verb: str, path: str, payload: Any = None) -> Any:
        self.calls.append((verb, path, payload))
        if verb == 'GET':
            return self.open_pulls
        if path.endswith('/assignees'):
            return {'assignees': [{'login': login} for login
                                  in payload['assignees']
                                  if login == 'octocat']}
        return {'number': 7, 'user': {'login': 'octocat'},
                'html_url': 'https://github.com/me/tool/pull/7'}


class Work:
    """A repository with a topic branch, next to its remote."""

    def __init__(self, root: Path) -> None:
        self.root = root / 'work'
        remote = root / 'me' / 'tool.git'
        subprocess.run(['git', 'init', '--quiet', '--bare',
                        '--initial-branch=master', str(remote)], check=True)
        subprocess.run(['git', 'init', '--quiet', '--initial-branch=master',
                        str(self.root)], check=True)
        self.git('remote', 'add', 'origin', str(remote))
        self.commit({'lib/login.rb': 'def old\nend\n', 'version.txt': '1.0\n',
                     'gone.txt': 'x\n'}, 'Start')
        self.git('push', '--quiet', 'origin', 'master')
        self.git('switch', '--quiet', '--create', BRANCH)

    def git(self, *arguments: str) -> None:
        subprocess.run(['git', '-C', str(self.root), *arguments], check=True)

    def commit(self, files: dict[str, str], message: str) -> None:
        for path, content in files.items():
            (self.root / path).parent.mkdir(parents=True, exist_ok=True)
            (self.root / path).write_bytes(content.encode())
        self.git('add', '--all')
        self.git('-c', 'user.name=test', '-c',
                 'user.email=test@example.invalid', '-c',
                 'commit.gpgsign=false', 'commit', '--quiet', '-m', message)

    def push(self) -> None:
        self.git('push', '--quiet', 'origin', BRANCH)


@pytest.fixture
def work(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Work:
    for name in ('GITHUB_REPOSITORY', 'GITHUB_OUTPUT', 'GITHUB_SERVER_URL',
                 'GITHUB_API_URL'):
        monkeypatch.delenv(name, raising=False)
    created = Work(tmp_path)
    monkeypatch.chdir(created.root)
    return created
