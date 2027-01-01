import re
from typing import TYPE_CHECKING

from ..error import SpreenPrError

if TYPE_CHECKING:
    from ..repository import Repository

PATHS = (
    '.github/PULL_REQUEST_TEMPLATE.md', '.github/pull_request_template.md',
    'PULL_REQUEST_TEMPLATE.md', 'pull_request_template.md',
    'docs/PULL_REQUEST_TEMPLATE.md', 'docs/pull_request_template.md',
)
DEFAULT = """\
## 1. Overview

## 2. Key Changes & Differences

## 3. Summary

## 4. References
"""
SECTIONS = {
    'overview': re.compile('overview|description|purpose|background', re.I),
    'changes': re.compile('change|difference', re.I),
    'summary': re.compile('summary', re.I),
    'references': re.compile('reference|link', re.I),
}


class Template:
    """A pull request template, split at its `##` headings. A section the
    tool knows by its heading is filled in; every other part stays as
    written."""

    def __init__(self, text: str) -> None:
        self._text = text

    @classmethod
    def load(cls, *, repository: 'Repository',
             path: str | None = None) -> 'Template':
        if path is not None:
            text = repository.read(path)
            if text is None:
                raise SpreenPrError(f'Template `{path}` does not exist')
            return cls(text)
        for name in PATHS:
            text = repository.read(name)
            if text is not None:
                return cls(text)
        return cls(DEFAULT)

    def fill(self, contents: dict[str, str]) -> str:
        left = list(SECTIONS)
        filled = []
        for heading, body in self._parts():
            key = next((name for name in left
                        if SECTIONS[name].search(heading)), None)
            if key is None:
                filled.append(heading + body)
                continue
            left.remove(key)
            content = contents[key].removesuffix('\n')
            filled.append(f'{heading.rstrip()}\n\n{content}\n\n')
        return f'{"".join(filled).rstrip()}\n'

    def _parts(self) -> list[tuple[str, str]]:
        """Heading and body pairs. Headings inside comments and code blocks
        do not count."""
        found = [('', '')]
        comment = fence = False
        for line in re.findall(r'[^\n]*\n|[^\n]+', self._text):
            if not comment and re.match(r'\s*(?:```|~~~)', line):
                fence = not fence
            if not comment and not fence and re.match(r'##\s', line):
                found.append((line, ''))
            else:
                heading, body = found[-1]
                found[-1] = (heading, body + line)
            if not fence:
                comment = self._open_comment(line, comment)
        return found

    @staticmethod
    def _open_comment(line: str, comment: bool) -> bool:
        opening, closing = line.rfind('<!--'), line.rfind('-->')
        return comment if opening == closing else opening > closing
