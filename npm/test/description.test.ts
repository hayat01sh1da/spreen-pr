import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Description, Repository, Template } from '../src/index.ts';
import { NO_REASON } from '../src/pull-request/description.ts';
import { BRANCH, TopicBranch } from './helper.ts';

const topicBranch = new TopicBranch();

function describe(): string {
  const repository = new Repository(topicBranch.work);
  const start = repository.mergeBase({ base: 'master', head: 'HEAD' });
  return new Description({
    title: 'Improve Login', head: BRANCH, base: 'master', slug: 'me/tool',
    commits: repository.commits({ from: start, to: 'HEAD' }),
    changes: repository.changes({ from: start, to: 'HEAD' }), sizes: () => [1, 1],
  }).render(Template.load({ repository }));
}

test('the commits say why and the diff says what', () => {
  topicBranch.commit(
    { 'version.txt': '1.1\n' }, 'Bump\n\nThe old one\nis outdated.\n\nCo-authored-by: A <a@example.invalid>',
  );
  const description = describe();

  assert.ok(description.includes(
    `**Improve Login**: 1 commit from \`${BRANCH}\` into \`master\`.  \n\nThe old one is outdated.  \n`,
  ));
  assert.ok(!description.includes('Co-authored-by'));
  assert.ok(description.includes('|`version.txt` |`1.0` |`1.1` |+1 / -1 lines |'));
});

test('the references escape the file names', () => {
  topicBranch.commit({ 'my [new]_(file).txt': '1\n' }, 'Add');
  const description = describe();

  assert.ok(description.includes('- [Issue #12](https://github.com/me/tool/issues/12)'));
  assert.ok(description.includes(
    `- [my \\[new\\]\\_(file).txt](https://github.com/me/tool/blob/${BRANCH}/my%20%5Bnew%5D_%28file%29.txt)`,
  ));
});

test('a missing reason is left as a comment', () => {
  topicBranch.commit({ a: '1\n' }, 'Add');

  assert.ok(describe().includes(NO_REASON));
});
