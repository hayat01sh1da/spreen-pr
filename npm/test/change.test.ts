import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Change } from '../src/index.ts';

function change(patch: string, path = 'lib/a.rb'): Change {
  return new Change({ kind: 'M', path, oldPath: path, patch });
}

test('the file headers are not changed lines', () => {
  const { removed, added } = change('--- a/a\n+++ b/a\n@@ -1 +1 @@\n-old\n+new\n');

  assert.deepEqual([removed, added], [['old'], ['new']]);
});

test('definitions are sorted by what happened', () => {
  const patch = '@@ -1 +1 @@\n-def old\n-def same(a)\n+def same(b)\n+def fresh?\n+def _hidden\n';

  assert.deepEqual(change(patch).definitions, { Adds: ['fresh?'], Changes: ['same'], Removes: ['old'] });
  assert.deepEqual(change('@@ -1 +1 @@\n+def fresh\n', 'notes.txt').definitions, {});
  assert.deepEqual(
    change('@@ -1 +1 @@\n+  export async function fresh() {\n', 'a.ts').definitions, { Adds: ['fresh'] },
  );
});

test('tests and binary files are recognised', () => {
  assert.ok(change('', 'test/a.rb').isTest);
  assert.ok(!change('').isTest);
  assert.ok(change('Binary files a/a and b/a differ\n').isBinary);
});
