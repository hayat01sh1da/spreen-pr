"""Markdown fragments the description is made of."""

import re

CELL_LIMIT = 120


def table(*, headings: list[str], rows: list[list[str]]) -> str:
    lines = [f'|{" |".join(cells)} |\n' for cells in [headings, *rows]]
    lines.insert(1, f'|{":-|" * len(headings)}\n')
    return ''.join(lines)


def code(text: str) -> str:
    """A code span that survives backticks and pipes. Inside a table no
    escape keeps every pipe intact, so text with one is spelled out in
    HTML."""
    text = text.strip()
    if len(text) > CELL_LIMIT:
        text = f'{text[:CELL_LIMIT]}…'
    if '|' in text:
        spelled = re.sub(r'[^\w\s]', lambda char: f'&#{ord(char[0])};', text,
                         flags=re.ASCII)
        return f'<code>{spelled}</code>'
    runs = [len(run) for run in re.findall(r'`+', text)]
    fence = '`' * (max(runs, default=0) + 1)
    pad = ' ' if text.startswith('`') or text.endswith('`') else ''
    return f'{fence}{pad}{text}{pad}{fence}'


def plain(text: str) -> str:
    """Text from a commit message: no table breaks, no HTML and no mentions,
    so that `@types/node` does not notify anybody."""
    parts = []
    for part in re.split(r'(`[^`]*`)', text):
        if part.startswith('`') and len(part) > 1:
            part = code(part[1:-1]) if '|' in part else part
        else:
            part = part.replace('\\', '\\\\').replace('<', '&lt;') \
                .replace('|', '&#124;')
            part = re.sub(r'@(?=\w)', '@<!-- -->', part, flags=re.ASCII)
        parts.append(part)
    return ''.join(parts)


def prose(paragraph: str) -> str:
    """One sentence per line, each ending with a Markdown line break."""
    sentences = re.split(
        r'(?<=[.!?]) (?=[A-Z`"(\[*])|(?<=。)', ' '.join(paragraph.split()))
    return ''.join(f'{sentence.strip()}  \n'
                   for sentence in sentences if sentence)


def plural(*, count: int, noun: str) -> str:
    return f'{count} {noun}{"" if count == 1 else "s"}'
