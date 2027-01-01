import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Change } from '../src/index.ts';
import { rowOf } from '../src/pull-request/row.ts';

function cells(kind: string, patch: string, oldPath = 'a.txt'): string[] {
  return rowOf({ change: new Change({ kind, path: 'a.txt', oldPath, patch }), commits: [], sizes: () => [3, 4] });
}

test('new and removed files', () => {
  assert.deepEqual(cells('A', '@@ -0,0 +1 @@\n+x\n'), ['`a.txt`', '-', 'New file', '+1 / -0 lines']);
  assert.deepEqual(cells('D', '@@ -1 +0,0 @@\n-x\n'), ['`a.txt`', 'Existing file', 'Removed', '+0 / -1 lines']);
});

test('a small change is quoted and a larger one measured', () => {
  assert.deepEqual(cells('M', '@@ -1 +1 @@\n-1.0\n+1.1\n'), ['`a.txt`', '`1.0`', '`1.1`', '+1 / -1 lines']);
  assert.deepEqual(cells('M', '@@ -0,0 +1 @@\n+x\n'), ['`a.txt`', '3 lines', '4 lines', '+1 / -0 lines']);
});

test('a rename shows both paths', () => {
  assert.deepEqual(cells('R', '', 'b.txt'), [
    '`a.txt`', '`b.txt`<br />3 lines', '`a.txt`<br />4 lines', '+0 / -0 lines',
  ]);
});

test('a binary file has no lines', () => {
  assert.deepEqual(cells('M', 'Binary files a/a.txt and b/a.txt differ\n'), ['`a.txt`', '-', '-', 'Binary file']);
});
