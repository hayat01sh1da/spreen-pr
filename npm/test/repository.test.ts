import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Repository } from '../src/index.ts';
import { BRANCH, TopicBranch } from './helper.ts';

const topicBranch = new TopicBranch();

test('the remote names the repository', () => {
  const { slug, branch, defaultBranch } = new Repository(topicBranch.work);

  assert.deepEqual([slug, branch, defaultBranch], ['me/tool', BRANCH, 'master']);
});

test('commits and changes since the base', () => {
  topicBranch.commit({ 'version.txt': '1.1\n' }, 'Bump\n\nBecause');
  topicBranch.git('mv', 'gone.txt', 'moved.txt');
  topicBranch.commit({}, 'Move');
  const repository = new Repository(topicBranch.work);
  const start = repository.mergeBase('master', 'HEAD');

  assert.deepEqual(repository.commits(start, 'HEAD'), [
    { subject: 'Bump', body: 'Because', files: ['version.txt'] },
    { subject: 'Move', body: '', files: ['gone.txt', 'moved.txt'] },
  ]);
  assert.deepEqual(repository.changes(start, 'HEAD').map(({ kind, oldPath, path }) => [kind, oldPath, path]), [
    ['R', 'gone.txt', 'moved.txt'], ['M', 'version.txt', 'version.txt'],
  ]);
  assert.equal(repository.lineCount('HEAD', 'version.txt'), 1);
});

test('only a pushed branch is on the remote', () => {
  const repository = new Repository(topicBranch.work);

  assert.equal(repository.pushedCommit(BRANCH), undefined);
  topicBranch.git('push', '--quiet', 'origin', BRANCH);

  assert.equal(repository.pushedCommit(BRANCH), repository.headCommit);
});

test('an unknown base is an error', () => {
  const repository = new Repository(topicBranch.work);

  assert.throws(() => repository.mergeBase('nowhere', 'HEAD'), /No common history with `nowhere`/);
});
