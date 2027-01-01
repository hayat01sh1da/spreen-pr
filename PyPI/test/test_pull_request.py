import os
from pathlib import Path

import pytest
from conftest import BRANCH, FakeClient, Work

from spreen_pr.pull_request.cli import main
from spreen_pr.pull_request.description import NO_REASON


def test_the_description_follows_the_diff_and_the_commits(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    os.remove('gone.txt')
    work.commit({'version.txt': '1.1\n'},
                'Bump the version\n\nThe old one\nis outdated. '
                'Users | asked @octocat.\n\n'
                'Co-authored-by: Someone <a@example.invalid>')
    work.commit({'lib/login.rb': 'def fresh?\nend\n\ndef more\nend\n',
                 'test/login_test.rb': '1\n2\n3\n'}, 'Add more')

    assert main(argv=['--dry-run'], client=FakeClient()) == 0
    out = capsys.readouterr().out
    assert 'Title: [service] Improve Login\n' in out
    assert (f'**Improve Login**: 2 commits from `{BRANCH}` into `master`.  \n'
            '\nThe old one is outdated.  \n'
            'Users &#124; asked @<!-- -->octocat.  \n') in out
    assert 'Co-authored-by' not in out
    assert ('|`version.txt` |`1.0` |`1.1` '
            '|Bump the version<br />+1 / -1 lines |') in out
    assert '|`gone.txt` |Existing file |Removed |' in out
    assert ('Adds `fresh?`, `more`<br />Removes `old`<br />Add more<br />'
            '+4 / -1 lines |') in out
    assert ('- 4 files changed (1 added, 1 removed, 2 modified), '
            '+8 / -3 lines') in out


def test_the_references_link_the_issue_and_the_remaining_files(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    os.remove('gone.txt')
    work.commit({'my file.txt': '1\n'}, 'Add')
    main(argv=['--dry-run'], client=FakeClient())

    out = capsys.readouterr().out
    assert '- [Issue #12](https://github.com/me/tool/issues/12)' in out
    assert (f'(https://github.com/me/tool/blob/{BRANCH}/my%20file.txt)'
            in out)
    assert '/gone.txt)' not in out
    assert NO_REASON in out


def test_pipes_and_backslashes_do_not_break_the_table(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.commit({'version.txt': 'a\\|b\n'}, 'Allow a\\|b and `c|d`')
    main(argv=['--dry-run'], client=FakeClient())

    out = capsys.readouterr().out
    assert ('|`version.txt` |`1.0` |<code>a&#92;&#124;b</code> '
            '|+1 / -1 lines |') in out
    assert '- Allow a\\\\&#124;b and <code>c&#124;d</code>\n' in out


def test_a_rename_shows_both_paths(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.git('mv', 'gone.txt', 'moved.txt')
    work.commit({}, 'Move')
    main(argv=['--dry-run'], client=FakeClient())

    assert ('|`moved.txt` |`gone.txt`<br />1 line |`moved.txt`<br />1 line '
            '|+0 / -0 lines |') in capsys.readouterr().out


def test_private_names_are_left_out(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.commit({'app.py': 'class Client:\n    def _hidden(self):\n'
                           '        pass\n'}, 'Add')
    main(argv=['--dry-run'], client=FakeClient())

    assert '|Adds `Client`<br />+3 / -0 lines |' in capsys.readouterr().out


def test_only_known_sections_of_the_template_are_filled(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.commit({'.github/PULL_REQUEST_TEMPLATE.md':
                 'Hello\n\n## Summary\n\n<!-- example\n## Not a heading\n-->'
                 '\n\n## Checklist\n\n- [ ] Tested\n'}, 'Add')
    main(argv=['--dry-run'], client=FakeClient())

    out = capsys.readouterr().out
    assert 'Hello\n\n## Summary\n\n- Add\n' in out
    assert 'Not a heading' not in out
    assert '## Checklist\n\n- [ ] Tested\n' in out
    assert 'Overview' not in out


def test_opening_assigns_the_author(
        work: Work, capsys: pytest.CaptureFixture[str], tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch) -> None:
    work.commit({'a': '1\n'}, 'Add')
    work.push()
    output = tmp_path / 'output'
    monkeypatch.setenv('GITHUB_OUTPUT', str(output))
    client = FakeClient()

    assert main(argv=[], client=client) == 0
    assert capsys.readouterr().out == \
        'Opened https://github.com/me/tool/pull/7\n'
    payload = client.calls[1][2]
    assert payload.pop('body')
    assert payload == {'title': '[service] Improve Login', 'head': BRANCH,
                       'base': 'master', 'draft': False}
    assert client.calls[2] == (
        'POST', 'repos/me/tool/issues/7/assignees',
        {'assignees': ['octocat']})
    assert 'created=true\nnumber=7\n' in output.read_text()


def test_an_ignored_assignee_is_reported(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.commit({'a': '1\n'}, 'Add')
    work.push()

    assert main(argv=['--assignee', 'octocat', '--assignee', 'a-bot'],
                client=FakeClient()) == 0
    assert capsys.readouterr().err == 'Could not assign a-bot\n'


def test_an_unpushed_branch_is_not_opened(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.commit({'a': '1\n'}, 'Add')
    client = FakeClient()

    assert main(argv=[], client=client) == 1
    assert f'git push -u origin {BRANCH}' in capsys.readouterr().err
    assert [call[0] for call in client.calls] == ['GET']


def test_an_open_pull_request_is_only_changed_on_request(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.commit({'a': '1\n'}, 'Add')
    work.push()
    client = FakeClient([{'number': 3, 'html_url': 'URL', 'title': 'T'}])

    main(argv=[], client=client)
    assert capsys.readouterr().out == 'Already open: URL\n'
    assert [call[0] for call in client.calls] == ['GET']
    main(argv=['--update'], client=client)
    assert capsys.readouterr().out == 'Updated the description of URL\n'
    assert list(client.calls[-1][2]) == ['body']


def test_a_branch_without_changes_opens_nothing(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    client = FakeClient()

    assert main(argv=[], client=client) == 0
    assert 'has no changes against `master`' in capsys.readouterr().out
    assert client.calls == []


def test_the_base_branch_is_rejected(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.git('switch', '--quiet', 'master')

    assert main(argv=[], client=FakeClient()) == 1
    assert '`master` is the base branch' in capsys.readouterr().err


def test_a_branch_name_without_a_title_needs_one(
        work: Work, capsys: pytest.CaptureFixture[str]) -> None:
    work.git('switch', '--quiet', '--create', 'quick')
    work.commit({'a': '1\n'}, 'Add')

    assert main(argv=['--dry-run'], client=FakeClient()) == 1
    assert 'does not match the expected' in capsys.readouterr().err
    assert main(
        argv=['--dry-run', '--title', 'Quick Fix'], client=FakeClient()) == 0
    assert 'Title: Quick Fix\n' in capsys.readouterr().out
