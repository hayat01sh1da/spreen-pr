from collections.abc import Callable
from typing import TYPE_CHECKING

from .. import markdown
from .change import Change

if TYPE_CHECKING:
    from ..repository import Commit

NAME_LIMIT = 5
SUBJECT_LIMIT = 3
Sizes = Callable[[Change], tuple[int, int]]


class Row:
    """One row of the table of changes."""

    def __init__(self, *, change: Change, commits: list['Commit'],
                 sizes: Sizes) -> None:
        self._change = change
        self._commits = commits
        self._sizes = sizes

    def cells(self) -> list[str]:
        return [markdown.code(self._change.path), *self._sides(),
                self._details()]

    def _sides(self) -> list[str]:
        """The file before and after the change."""
        change = self._change
        if change.is_added:
            return ['-', 'New file']
        if change.is_deleted:
            return ['Existing file', 'Removed']
        sides: list[list[str]] = [[], []]
        if change.is_renamed:
            for side, path in zip(sides, (change.old_path, change.path)):
                side.append(markdown.code(path))
        if not change.binary:
            for side, content in zip(sides,
                                     self._quoted() or self._measured()):
                side.append(content)
        return ['<br />'.join(side) or '-' for side in sides]

    def _quoted(self) -> list[str] | None:
        """A change of one or two lines is quoted, a larger one is
        measured."""
        pair = [self._change.removed, self._change.added]
        if len(pair[0]) != len(pair[1]) or not 1 <= len(pair[0]) <= 2:
            return None
        if any(not line.strip() for line in pair[0] + pair[1]):
            return None
        return ['<br />'.join(dict.fromkeys(map(markdown.code, lines)))
                for lines in pair]

    def _measured(self) -> list[str]:
        return [markdown.plural(count=count, noun='line')
                for count in self._sizes(self._change)]

    def _details(self) -> str:
        change = self._change
        parts = [f'{verb} {self._listing(names)}'
                 for verb, names in change.definitions().items()]
        if len(self._commits) > 1:
            parts += self._subjects()
        parts.append('Binary file' if change.binary else
                     f'+{len(change.added)} / -{len(change.removed)} lines')
        return '<br />'.join(parts)

    @staticmethod
    def _listing(names: list[str]) -> str:
        shown = ', '.join(f'`{name}`' for name in names[:NAME_LIMIT])
        rest = len(names) - NAME_LIMIT
        return f'{shown} and {rest} more' if rest > 0 else shown

    def _subjects(self) -> list[str]:
        paths = {self._change.path, self._change.old_path}
        subjects = [markdown.plain(commit.subject)
                    for commit in self._commits
                    if paths.intersection(commit.files)]
        return list(dict.fromkeys(subjects))[:SUBJECT_LIMIT]
