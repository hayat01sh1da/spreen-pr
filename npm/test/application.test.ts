import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Application, SpreenPrError } from '../src/index.ts';

const BRANCH = 'hayat01sh1da/issue-xxxxx/service/this_is_a_test_branch';
const HOTFIX = 'hayat01sh1da/issue-xxxxx/hotfix/service/this_is_a_test_branch';

test('the title', () => {
  assert.equal(Application.run({ branchName: BRANCH }), '[service] This Is A Test Branch');
});

test('the title of a hotfix', () => {
  assert.equal(Application.run({ branchName: HOTFIX }), '[Hotfix][service] This Is A Test Branch');
});

test('the title of a summary in kebab case', () => {
  const branchName = 'hayat01sh1da/issue-xxxxx/service/this-is-a-TEST-branch-';

  assert.equal(Application.run({ branchName }), '[service] This Is A Test Branch');
});

test('the labels', () => {
  assert.deepEqual(new Application({ branchName: BRANCH }).labels, ['service']);
  assert.deepEqual(new Application({ branchName: HOTFIX }).labels, ['Hotfix', 'service']);
});

test('the title and the labels as JSON', () => {
  assert.equal(
    JSON.stringify(new Application({ branchName: HOTFIX })),
    '{"title":"[Hotfix][service] This Is A Test Branch","labels":["Hotfix","service"]}',
  );
});

test('a branch name of another shape is refused', () => {
  for (const branchName of ['main', '', 'hayat01sh1da//service/this_is_a_test_branch']) {
    assert.throws(() => Application.run({ branchName }), (error) => {
      assert.ok(error instanceof SpreenPrError);
      assert.match(error.message, /does not match the expected/);
      return true;
    });
  }
});
