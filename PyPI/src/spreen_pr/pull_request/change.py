import re

_CODE = re.compile(
    r'\.(?:rb|rake|py|js|jsx|mjs|cjs|ts|tsx|vue|go|rs|java|kt|php|cs|swift)\Z')
_DEFINITION = re.compile(
    r'\s*(?:(?:export|default|public|private|protected|static|async|abstract'
    r'|final|pub)\s+)*'
    r'(?:def|class|module|function|interface|enum|struct|trait|func|fn)\s+'
    r'(?:self\.)?([A-Za-z]\w*(?:::\w+)*[?!]?)', re.ASCII)
_TEST = re.compile(
    r'(?:\A|/)(?:tests?|spec|__tests__)/|(?:\A|/)test_[^/]+\Z'
    r'|[._](?:test|spec)\.[^/]+\Z')
_BINARY = re.compile(r'^(?:Binary files |GIT binary patch)', re.MULTILINE)


class Change:
    """One file of the diff."""

    def __init__(self, *, kind: str, path: str, old_path: str,
                 patch: str) -> None:
        self.kind = kind
        self.path = path
        self.old_path = old_path
        self.binary = _BINARY.search(patch) is not None
        lines = self._hunks(patch)
        self.added = [line[1:] for line in lines if line.startswith('+')]
        self.removed = [line[1:] for line in lines if line.startswith('-')]

    @property
    def is_test(self) -> bool:
        return _TEST.search(self.path) is not None

    @property
    def is_added(self) -> bool:
        return self.kind in 'AC'

    @property
    def is_deleted(self) -> bool:
        return self.kind == 'D'

    @property
    def is_renamed(self) -> bool:
        return self.kind == 'R'

    def definitions(self) -> dict[str, list[str]]:
        """The names defined on both sides are the ones whose definition
        changed. Names with a leading underscore are private and left
        out."""
        if not _CODE.search(self.path):
            return {}
        after = self._names(self.added)
        before = self._names(self.removed)
        found = {
            'Adds': [name for name in after if name not in before],
            'Changes': [name for name in after if name in before],
            'Removes': [name for name in before if name not in after],
        }
        return {verb: names for verb, names in found.items() if names}

    @staticmethod
    def _hunks(patch: str) -> list[str]:
        """The changed lines, without the file headers before the first
        hunk."""
        lines = [line.removesuffix('\r') for line in patch.split('\n')]
        for index, line in enumerate(lines):
            if line.startswith('@@'):
                return lines[index:]
        return []

    @staticmethod
    def _names(lines: list[str]) -> list[str]:
        matches = (_DEFINITION.match(line) for line in lines)
        return list(dict.fromkeys(match[1] for match in matches if match))
