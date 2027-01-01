"""Command line interface behind the `pr-open` executable."""

import argparse
import os
import re
import sys
from typing import Any

from .. import __version__
from ..client import Client
from ..error import SpreenPrError
from ..repository import Repository
from .opener import Opener


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog='pr-open',
        description='Open the pull request of a topic branch, with a title '
                    'from the branch name and a description from the diff.')
    parser.add_argument(
        '--base', metavar='BRANCH',
        help='Branch to merge into (default: the default branch)')
    parser.add_argument(
        '--head', metavar='BRANCH',
        help='Topic branch (default: the current branch)')
    parser.add_argument(
        '--title', help='Title (default: derived from the branch name)')
    parser.add_argument(
        '--template', metavar='PATH',
        help='Template (default: .github/PULL_REQUEST_TEMPLATE.md)')
    parser.add_argument(
        '--assignee', metavar='LOGIN', action='append', default=[],
        help='User to assign, repeatable (default: the author)')
    parser.add_argument('--draft', action='store_true',
                        help='Open the pull request as a draft')
    parser.add_argument(
        '--update', action='store_true',
        help='Rewrite the description when the pull request is already open')
    parser.add_argument('--body', metavar='PATH',
                        help='Also write the description to PATH')
    parser.add_argument(
        '--dry-run', action='store_true',
        help='Print the title and the description without opening anything')
    parser.add_argument('--version', action='version', version=__version__)
    return parser


def _write_outputs(**outputs: Any) -> None:
    """Step outputs for the workflow that runs the command."""
    path = os.environ.get('GITHUB_OUTPUT')
    if path:
        with open(path, 'a', encoding='utf-8') as file:
            for key, value in outputs.items():
                value = str(value).lower() if isinstance(value, bool) \
                    else re.sub(r'[\r\n]+', ' ', str(value))
                file.write(f'{key}={value}\n')


def _run(args: argparse.Namespace, client: Client) -> None:
    opener = Opener(repository=Repository(), head=args.head, base=args.base,
                    title=args.title, template=args.template)
    if not opener.changed:
        print(f'`{opener.head}` has no changes against `{opener.base}`.')
        _write_outputs(created=False)
        return
    if args.body:
        with open(args.body, 'w', encoding='utf-8', newline='\n') as file:
            file.write(opener.body)
    if args.dry_run:
        print(f'Title: {opener.title}\n\n{opener.body}', end='')
        return
    pull = opener.existing(client)
    if pull is None:
        _create(opener, args, client)
        return
    if args.update:
        opener.update(client=client, pull=pull)
    print('Updated the description of' if args.update else 'Already open:',
          pull['html_url'])
    _write_outputs(created=False, number=pull['number'],
                   url=pull['html_url'], title=pull['title'])


def _create(opener: Opener, args: argparse.Namespace, client: Client) -> None:
    pull, ignored = opener.open(
        client=client, assignees=args.assignee, draft=args.draft)
    print(f'Opened {pull["html_url"]}')
    if ignored:
        print(f'Could not assign {", ".join(ignored)}', file=sys.stderr)
    _write_outputs(created=True, number=pull['number'], url=pull['html_url'],
                   title=opener.title)


def main(*, argv: list[str] | None = None,
         client: Client | None = None) -> int:
    args = _build_parser().parse_args(argv)
    try:
        _run(args, client or Client())
    except (SpreenPrError, ValueError, OSError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
