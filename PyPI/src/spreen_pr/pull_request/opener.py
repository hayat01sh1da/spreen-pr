import urllib.parse
from functools import cached_property
from typing import Any

from ..application import Application
from ..client import Client
from ..error import SpreenPrError
from ..repository import Repository
from .change import Change
from .description import Description
from .template import Template


class Opener:
    """Opens the pull request of a pushed branch and assigns it."""

    def __init__(self, *, repository: Repository, head: str | None = None,
                 base: str | None = None, title: str | None = None,
                 template: str | None = None) -> None:
        self._repository = repository
        self.head = head or repository.branch()
        self.base = base or repository.default_branch()
        self._given = title
        self._template = template
        if self.head == self.base:
            raise SpreenPrError(f'`{self.head}` is the base branch; '
                                'switch to a topic branch')

    @property
    def title(self) -> str:
        return self._given or Application.run(branch_name=self.head)

    @cached_property
    def body(self) -> str:
        repository = self._repository

        def sizes(change: Change) -> tuple[int, int]:
            return (repository.line_count(commit=self._start,
                                          path=change.old_path),
                    repository.line_count(commit=self._end, path=change.path))

        return Description(
            title=self.title, head=self.head, base=self.base,
            slug=repository.slug(),
            commits=repository.commits(start=self._start, end=self._end),
            changes=self._changes, sizes=sizes,
        ).render(Template.load(repository=repository, path=self._template))

    @property
    def changed(self) -> bool:
        return bool(self._changes)

    def existing(self, client: Client) -> dict[str, Any] | None:
        """The open pull request of the branch."""
        slug = self._repository.slug()
        query = urllib.parse.urlencode({
            'state': 'open', 'head': f'{slug.split("/")[0]}:{self.head}',
            'base': self.base})
        pulls = client.get(f'repos/{slug}/pulls?{query}')
        return pulls[0] if pulls else None

    def open(self, *, client: Client, assignees: list[str],
             draft: bool = False) -> tuple[dict[str, Any], list[str]]:
        """Without assignees, whoever opened the pull request is assigned."""
        self._ensure_pushed()
        pull = client.post(
            path=f'repos/{self._repository.slug()}/pulls',
            payload={'title': self.title, 'head': self.head,
                     'base': self.base, 'body': self.body, 'draft': draft})
        wanted = assignees or [pull['user']['login']]
        return pull, self._assign(client, pull['number'], wanted)

    def update(self, *, client: Client, pull: dict[str, Any]) -> None:
        self._ensure_pushed()
        client.patch(path=f'repos/{self._repository.slug()}/pulls/'
                     f'{pull["number"]}', payload={'body': self.body})

    @cached_property
    def _changes(self) -> list[Change]:
        return self._repository.changes(start=self._start, end=self._end)

    @cached_property
    def _start(self) -> str:
        return self._repository.merge_base(base=self.base, head=self._end)

    @cached_property
    def _end(self) -> str:
        """The checked-out commit when the branch is checked out, as in
        CI."""
        commit = self._repository.commit(self.head)
        try:
            current = self._repository.branch() == self.head
        except SpreenPrError:
            current = commit is None
        if current:
            return self._repository.head_commit()
        if commit is None:
            raise SpreenPrError(f'Branch `{self.head}` does not exist')
        return commit

    def _ensure_pushed(self) -> None:
        if self._repository.pushed_commit(self.head) != self._end:
            raise SpreenPrError(
                f'`{self.head}` is not up to date on the remote; '
                f'run `git push -u origin {self.head}` first')

    def _assign(self, client: Client, number: int,
                wanted: list[str]) -> list[str]:
        """GitHub ignores users who cannot be assigned, so the answer is
        compared with the request."""
        try:
            answer = client.post(
                path=f'repos/{self._repository.slug()}/issues/{number}'
                     '/assignees',
                payload={'assignees': wanted})
        except SpreenPrError:
            return wanted
        got = {user['login'].lower() for user in answer['assignees']}
        return [login for login in wanted if login.lower() not in got]
