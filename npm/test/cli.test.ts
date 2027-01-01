import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLI, VERSION } from '../src/index.ts';
import { StringOutput, TopicBranch } from './helper.ts';

function start(...argv: string[]): { status: number; out: string; err: string } {
  const [stdout, stderr] = [new StringOutput(), new StringOutput()];
  return { status: CLI.start({ argv, streams: { stdout, stderr } }), out: stdout.text, err: stderr.text };
}

new TopicBranch();

test('the text format', () => {
  assert.deepEqual(start('hayat01sh1da/issue-xxxxx/service/this_is_a_test_branch'), {
    status: 0, out: '[service] This Is A Test Branch\n', err: '',
  });
});

test('the JSON format', () => {
  const { status, out } = start('hayat01sh1da/issue-xxxxx/hotfix/service/this_is_a_test_branch', '--format', 'json');

  assert.equal(status, 0);
  assert.deepEqual(JSON.parse(out), {
    title: '[Hotfix][service] This Is A Test Branch', labels: ['Hotfix', 'service'],
  });
});

test('the current branch is the default', () => {
  assert.equal(start().out, '[service] Improve Login\n');
});

test('an invalid branch name', () => {
  const { status, err } = start('main');

  assert.equal(status, 1);
  assert.match(err, /does not match the expected/);
});

test('an invalid format', () => {
  const { status, err } = start('hayat01sh1da/issue-xxxxx/service/topic', '--format', 'yaml');

  assert.equal(status, 1);
  assert.match(err, /invalid argument/);
});

test('the version', () => {
  assert.deepEqual(start('--version'), { status: 0, out: `${VERSION}\n`, err: '' });
});

test('the help', () => {
  const { status, out } = start('--help');

  assert.equal(status, 0);
  assert.match(out, /Usage: pr-title \[BRANCH_NAME\] \[options\]/);
});
