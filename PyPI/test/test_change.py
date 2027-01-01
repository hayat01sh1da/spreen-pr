from spreen_pr.pull_request.change import Change


def change(patch: str, path: str = 'lib/a.rb') -> Change:
    return Change(kind='M', path=path, old_path=path, patch=patch)


def test_the_file_headers_are_not_changed_lines() -> None:
    subject = change('--- a/a\n+++ b/a\n@@ -1 +1 @@\n-old\n+new\n')

    assert (subject.removed, subject.added) == (['old'], ['new'])


def test_definitions_are_sorted_by_what_happened() -> None:
    subject = change('@@ -1 +1 @@\n-def old\n-def same(a)\n+def same(b)\n'
                     '+def fresh?\n+def _hidden\n')

    assert subject.definitions() == {
        'Adds': ['fresh?'], 'Changes': ['same'], 'Removes': ['old']}
    assert change('@@ -1 +1 @@\n+def fresh\n',
                  'notes.txt').definitions() == {}


def test_tests_and_binary_files_are_recognised() -> None:
    assert change('', 'test/a.rb').is_test
    assert not change('').is_test
    assert change('Binary files a/a and b/a differ\n').binary
