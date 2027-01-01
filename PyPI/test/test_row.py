from spreen_pr.pull_request.change import Change
from spreen_pr.pull_request.row import Row


def cells(kind: str, patch: str, old_path: str = 'a.txt') -> list[str]:
    change = Change(kind=kind, path='a.txt', old_path=old_path, patch=patch)
    return Row(change=change, commits=[], sizes=lambda _: (3, 4)).cells()


def test_new_and_removed_files() -> None:
    assert cells('A', '@@ -0,0 +1 @@\n+x\n') == [
        '`a.txt`', '-', 'New file', '+1 / -0 lines']
    assert cells('D', '@@ -1 +0,0 @@\n-x\n') == [
        '`a.txt`', 'Existing file', 'Removed', '+0 / -1 lines']


def test_a_small_change_is_quoted_and_a_larger_one_measured() -> None:
    assert cells('M', '@@ -1 +1 @@\n-1.0\n+1.1\n') == [
        '`a.txt`', '`1.0`', '`1.1`', '+1 / -1 lines']
    assert cells('M', '@@ -0,0 +1 @@\n+x\n') == [
        '`a.txt`', '3 lines', '4 lines', '+1 / -0 lines']


def test_a_rename_shows_both_paths() -> None:
    assert cells('R', '', 'b.txt') == [
        '`a.txt`', '`b.txt`<br />3 lines', '`a.txt`<br />4 lines',
        '+0 / -0 lines']
