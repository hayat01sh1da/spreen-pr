import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Opener, Repository, SpreenPrError } from '../src/index.ts';
import { BRANCH, FakeClient, TopicBranch } from './helper.ts';

const topicBranch = new TopicBranch();
let client = new FakeClient();

beforeEach(() => {
  client = new FakeClient();
  topicBranch.commit({ a: '1\n' }, 'Add');
});

function createOpener(): Opener {
  return new Opener({ repository: new Repository(topicBranch.work) });
}

test('the branch gives the title', () => {
  const { title, base, isChanged } = createOpener();

  assert.deepEqual([title, base, isChanged], ['[service] Improve Login', 'master', true]);
});

test('only a pushed branch is opened', async () => {
  await assert.rejects(createOpener().open({ client }), SpreenPrError);
  assert.deepEqual(client.calls, []);
  topicBranch.git('push', '--quiet', 'origin', BRANCH);
  const [pull, ignored] = await createOpener().open({ client, assignees: ['octocat', 'a-bot'] });

  assert.deepEqual([pull.number, ignored], [7, ['a-bot']]);
});

test('the open pull request is looked up by branch', async () => {
  assert.equal(await createOpener().existing(client), undefined);
  assert.deepEqual(client.calls, [
    ['get', 'repos/me/tool/pulls?state=open&head=me%3Ame%2Fissue-12%2Fservice%2Fimprove-login&base=master'],
  ]);
});
