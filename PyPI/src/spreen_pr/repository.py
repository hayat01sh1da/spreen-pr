"""The git repository the pull request is opened from."""

import os
import re
import subprocess
from dataclasses import dataclass
from pathlib import Path

from .error import SpreenPrError
from .pull_request.change import Change


@dataclass(frozen=True, kw_only=True)
class Commit:
    subject: str
    body: str
    files: list[str]


class Repository:
    """Only reads: it never commits or pushes."""

    def __init__(self, root: str = '.') -> None:
        self.root = Path(root)

    def branch(self) -> str:
        name = self._git('branch', '--show-current').strip()
        if not name:
            raise SpreenPrError('No branch is checked out; pass --head BRANCH')
        return name

    def default_branch(self) -> str:
        """The default branch of the remote, as far as the clone knows it."""
        head = (self._try('symbolic-ref', '--short',
                          'refs/remotes/origin/HEAD') or '').strip()
        if head:
            return head.removeprefix('origin/')
        for name in ('master', 'main'):
            if self.commit(name):
                return name
        raise SpreenPrError(
            'The base branch could not be detected; pass --base BRANCH')

    def slug(self) -> str:
        """`owner/name` on GitHub."""
        from_ci = os.environ.get('GITHUB_REPOSITORY', '')
        if from_ci:
            return from_ci
        url = (self._try('remote', 'get-url', 'origin') or '').strip()
        match = re.search(r'[:/]([^/:]+/[^/]+?)(?:\.git)?/?\Z', url)
        if match is None:
            raise SpreenPrError('The GitHub repository could not be read '
                                'from the remote `origin`')
        return match[1]

    def commit(self, name: str) -> str | None:
        """The commit of a branch, the remote copy first."""
        for ref in (f'refs/remotes/origin/{name}', f'refs/heads/{name}'):
            sha = (self._try('rev-parse', '--verify', '--quiet',
                             f'{ref}^{{commit}}') or '').strip()
            if sha:
                return sha
        return None

    def head_commit(self) -> str:
        return self._git('rev-parse', '--verify', 'HEAD').strip()

    def pushed_commit(self, name: str) -> str | None:
        """What the remote has for the branch right now, None when it is not
        pushed."""
        answer = self._git('ls-remote', 'origin', f'refs/heads/{name}')
        return answer.split()[0] if answer.strip() else None

    def merge_base(self, *, base: str, head: str) -> str:
        """The commit both branches have in common."""
        sha = self.commit(base)
        common = (self._try('merge-base', sha, head) or '').strip() \
            if sha else ''
        if common:
            return common
        raise SpreenPrError(
            f'No common history with `{base}`; fetch it first '
            '(actions/checkout needs fetch-depth: 0)')

    def commits(self, *, start: str, end: str) -> list[Commit]:
        log = self._git('log', '--reverse', '--no-merges',
                        '--format=%H%x1f%s%x1f%b%x1e', f'{start}..{end}')
        commits = []
        for entry in filter(None, (e.strip('\0\t\n\v\f\r ')
                                   for e in log.split('\x1e'))):
            sha, subject, body = entry.split('\x1f', 2)
            files = self._git('diff-tree', '--no-commit-id', '--root',
                              '--name-only', '-r', '-z', sha).split('\0')
            commits.append(Commit(subject=subject, body=body.strip(),
                                  files=[file for file in files if file]))
        return commits

    def changes(self, *, start: str, end: str) -> list[Change]:
        span = ['-M', '--no-ext-diff', '--no-textconv', '--no-color',
                '--submodule=short', start, end]
        status = iter(self._git('diff', '--name-status', '-z', *span)
                      .split('\0'))
        patches = re.split(r'^diff --git ', self._git(
            'diff', '--unified=0', *span), flags=re.MULTILINE)[1:]
        changes = []
        for patch in patches:
            kind = next(status)[0]
            old_path = next(status)
            path = next(status) if kind in 'RC' else old_path
            changes.append(
                Change(kind=kind, path=path, old_path=old_path, patch=patch))
        return changes

    def line_count(self, *, commit: str, path: str) -> int:
        """The number of lines a file has in a commit."""
        text = self._try('show', f'{commit}:{path}') or ''
        return text.count('\n') + (not text.endswith('\n') and text != '')

    def read(self, path: str) -> str | None:
        full = self.root / path
        if not full.is_file():
            return None
        return full.read_bytes().decode('utf-8', errors='replace') \
            .replace('\r\n', '\n')

    def _git(self, *arguments: str) -> str:
        try:
            result = subprocess.run(
                ['git', '-C', str(self.root), *arguments],
                capture_output=True)
        except OSError:
            raise SpreenPrError('git is not installed') from None
        if result.returncode != 0:
            message = result.stderr.decode('utf-8', errors='replace').strip()
            raise SpreenPrError(f'git {arguments[0]}: {message}')
        return result.stdout.decode('utf-8', errors='replace')

    def _try(self, *arguments: str) -> str | None:
        try:
            return self._git(*arguments)
        except SpreenPrError:
            return None
