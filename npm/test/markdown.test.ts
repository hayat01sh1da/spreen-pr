import assert from 'node:assert/strict';
import { test } from 'node:test';
import { code, plain, plural, prose, table } from '../src/markdown.ts';

test('a table has one line per row', () => {
  assert.equal(table({ headings: ['A', 'B'], rows: [['1', '2']] }), '|A |B |\n|:-|:-|\n|1 |2 |\n');
});

test('code survives backticks and pipes', () => {
  assert.equal(code(' a '), '`a`');
  assert.equal(code('a`b'), '``a`b``');
  assert.equal(code('a\\|b'), '<code>a&#92;&#124;b</code>');
});

test('long code is cut at a character', () => {
  assert.equal(code('😀'.repeat(121)), `\`${'😀'.repeat(120)}…\``);
});

test('plain text has no HTML and no mentions', () => {
  assert.equal(plain('<b> a\\|b `@me` @you'), '&lt;b> a\\\\&#124;b `@me` @<!-- -->you');
});

test('prose has one sentence per line', () => {
  assert.equal(prose('One.   Two\ne.g. this.'), 'One.  \nTwo e.g. this.  \n');
  assert.equal(prose('一。二。'), '一。  \n二。  \n');
});

test('long runs of spaces are quick', { timeout: 5_000 }, () => {
  assert.equal(prose(`a${' '.repeat(50_000)}b`), 'a b  \n');
});

test('plurals', () => {
  assert.deepEqual([1, 2].map((count) => plural({ count, noun: 'line' })), ['1 line', '2 lines']);
});
