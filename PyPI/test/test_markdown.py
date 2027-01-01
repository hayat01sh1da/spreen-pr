from spreen_pr import markdown


def test_a_table_has_one_line_per_row() -> None:
    assert markdown.table(headings=['A', 'B'], rows=[['1', '2']]) == \
        '|A |B |\n|:-|:-|\n|1 |2 |\n'


def test_code_survives_backticks_and_pipes() -> None:
    assert markdown.code(' a ') == '`a`'
    assert markdown.code('a`b') == '``a`b``'
    assert markdown.code('a\\|b') == '<code>a&#92;&#124;b</code>'


def test_plain_text_has_no_html_and_no_mentions() -> None:
    assert markdown.plain('<b> a\\|b `@me` @you') == \
        '&lt;b> a\\\\&#124;b `@me` @<!-- -->you'


def test_prose_has_one_sentence_per_line() -> None:
    assert markdown.prose('One.   Two\ne.g. this.') == \
        'One.  \nTwo e.g. this.  \n'


def test_long_runs_of_spaces_are_quick() -> None:
    assert markdown.prose(f'a{" " * 50_000}b') == 'a b  \n'


def test_plural() -> None:
    assert [markdown.plural(count=count, noun='line') for count in (1, 2)] == \
        ['1 line', '2 lines']
