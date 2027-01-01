import os
import re
import urllib.parse
from typing import TYPE_CHECKING

from .. import markdown
from .change import Change
from .row import Row, Sizes
from .template import Template

if TYPE_CHECKING:
    from ..repository import Commit

ROW_LIMIT = 50
COMMIT_LIMIT = 5
REFERENCE_LIMIT = 20
PROSE_LIMIT = 4_000
BODY_LIMIT = 65_000  # GitHub accepts 65,536 characters
TRAILER = re.compile(r'(?:[\w-]+-by: |🤖 )', re.I | re.ASCII)
LIST = re.compile(r'\s*(?:[-*+]|\d+\.)\s| {4}', re.ASCII)
NO_REASON = ('<!-- Explain why this change is needed: '
             'no commit message says so. -->')


class Description:
    """Writes the description from what git knows: the commits say why, the
    diff says what. A reason nobody wrote down is left as a comment."""

    def __init__(self, *, title: str, head: str, base: str, slug: str,
                 commits: list['Commit'], changes: list[Change],
                 sizes: Sizes) -> None:
        self._title = title
        self._head = head
        self._base = base
        self._slug = slug
        self._commits = commits
        self._changes = changes
        self._sizes = sizes

    def render(self, template: Template) -> str:
        body = template.fill({
            'overview': self._overview(),
            'changes': self._table(),
            'summary': self._summary(),
            'references': self._references(),
        })
        if len(body) > BODY_LIMIT:
            return f'{body[:BODY_LIMIT]}\n\n…\n'
        return body

    def _overview(self) -> str:
        topic = markdown.plain(
            re.sub(r'\A(?:\[[^\]]*\])+\s*', '', self._title))
        commits = markdown.plural(count=len(self._commits), noun='commit')
        return (f'**{topic}**: {commits} from `{self._head}` into '
                f'`{self._base}`.  \n\n{self._reasons() or NO_REASON}')

    def _reasons(self) -> str:
        """The bodies of the commit messages, without their trailers."""
        paragraphs = [
            self._paragraph(text) for commit in self._commits
            for text in re.split(r'\n{2,}', commit.body)]
        kept: list[str] = []
        length = 0
        for paragraph in dict.fromkeys(filter(None, paragraphs)):
            length += len(paragraph)
            if length > PROSE_LIMIT:
                break
            kept.append(paragraph)
        return '\n'.join(kept)

    @staticmethod
    def _paragraph(text: str) -> str:
        lines = [line for line in text.split('\n') if not TRAILER.match(line)]
        if not any(line.strip() for line in lines):
            return ''
        if any(LIST.match(line) for line in lines):
            return '\n'.join(map(markdown.plain, lines)) + '\n'
        return markdown.prose(markdown.plain(
            ' '.join(line.strip() for line in lines)))

    def _table(self) -> str:
        rows = [Row(change=change, commits=self._commits,
                    sizes=self._sizes).cells()
                for change in self._changes[:ROW_LIMIT]]
        rest = self._changes[ROW_LIMIT:]
        if rest:
            rows.append([markdown.plural(count=len(rest), noun='more file'),
                         '-', '-', self._totals(rest)])
        return markdown.table(
            headings=['Files', 'Before', 'After', 'Changes & Differences'],
            rows=rows)

    def _summary(self) -> str:
        lines = [markdown.plain(commit.subject)
                 for commit in self._commits[:COMMIT_LIMIT]]
        more = len(self._commits) - COMMIT_LIMIT
        if more > 0:
            lines.append(markdown.plural(count=more, noun='more commit'))
        files = markdown.plural(count=len(self._changes), noun='file')
        lines.append(f'{files} changed '
                     f'({self._kinds()}), {self._totals(self._changes)}')
        tests = sum(change.is_test for change in self._changes)
        test_files = markdown.plural(count=tests, noun='test file')
        lines.append(f'{test_files} changed'
                     if tests else 'No test files are changed')
        return ''.join(f'- {line}\n' for line in lines)

    def _kinds(self) -> str:
        counts = {
            'added': sum(change.is_added for change in self._changes),
            'renamed': sum(change.is_renamed for change in self._changes),
            'removed': sum(change.is_deleted for change in self._changes),
        }
        counts['modified'] = len(self._changes) - sum(counts.values())
        return ', '.join(f'{count} {kind}'
                         for kind, count in counts.items() if count)

    @staticmethod
    def _totals(changes: list[Change]) -> str:
        added = sum(len(change.added) for change in changes)
        removed = sum(len(change.removed) for change in changes)
        return f'+{added} / -{removed} lines'

    def _references(self) -> str:
        server = os.environ.get('GITHUB_SERVER_URL') or 'https://github.com'
        root = f'{server}/{self._slug}'
        head = self._encode(self._head)
        links = []
        issue = self._issue()
        if issue:
            links.append(f'- [Issue #{issue}]({root}/issues/{issue})\n')
        files = [change for change in self._changes if not change.is_deleted]
        for change in files[:REFERENCE_LIMIT]:
            label = re.sub(r'([\\\[\]_*])', r'\\\1', change.path)
            links.append(f'- [{label}]({root}/blob/{head}/'
                         f'{self._encode(change.path)})\n')
        links.append(f'- [All changes]({root}/compare/'
                     f'{self._encode(self._base)}...{head})\n')
        return ''.join(links)

    def _issue(self) -> str | None:
        """The issue number in a branch such as
        `user/issue-89/service/topic`."""
        for segment in self._head.split('/')[:-1]:
            match = re.fullmatch(r'(?:issues?[-_]?)?#?(\d+)', segment,
                                 re.I | re.ASCII)
            if match:
                return match[1]
        return None

    @staticmethod
    def _encode(path: str) -> str:
        return urllib.parse.quote(path, safe='/')
