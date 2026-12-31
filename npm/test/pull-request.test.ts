import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, test } from 'node:test';
import { PullRequestCLI } from '../src/index.ts';
import { NO_REASON } from '../src/pull-request/description.ts';
import { BRANCH, FakeClient, StringOutput, TopicBranch } from './helper.ts';

const topicBranch = new TopicBranch();
let client = new FakeClient();

beforeEach(() => { client = new FakeClient(); });

async function open(...argv: string[]): Promise<{ status: number; out: string; err: string }> {
  const [stdout, stderr] = [new StringOutput(), new StringOutput()];
  const status = await PullRequestCLI.start(argv, { client, stdout, stderr });
  return { status, out: stdout.text, err: stderr.text };
}

function assertIncludes(text: string, ...parts: string[]): void {
  for (const part of parts) assert.ok(text.includes(part), `${part} is missing in:\n${text}`);
}

test('the description follows the diff and the commits', async () => {
  rmSync(join(topicBranch.work, 'gone.txt'));
  topicBranch.commit({ 'version.txt': '1.1\n' }, [
    'Bump the version', '', 'The old one', 'is outdated. Users | asked @octocat.', '',
    'Co-authored-by: Someone <a@example.invalid>',
  ].join('\n'));
  topicBranch.commit(
    { 'lib/login.rb': 'def fresh?\nend\n\ndef more\nend\n', 'test/login_test.rb': '1\n2\n3\n' }, 'Add more',
  );
  const { out } = await open('--dry-run');

  assertIncludes(
    out,
    'Title: [service] Improve Login\n',
    `**Improve Login**: 2 commits from \`${BRANCH}\` into \`master\`.  \n\n` +
      'The old one is outdated.  \nUsers &#124; asked @<!-- -->octocat.  \n',
    '|`version.txt` |`1.0` |`1.1` |Bump the version<br />+1 / -1 lines |',
    '|`gone.txt` |Existing file |Removed |',
    'Adds `fresh?`, `more`<br />Removes `old`<br />Add more<br />+4 / -1 lines |',
    '- 4 files changed (1 added, 1 removed, 2 modified), +8 / -3 lines',
  );
  assert.ok(!out.includes('Co-authored-by'));
});

test('the references link the issue and the remaining files', async () => {
  rmSync(join(topicBranch.work, 'gone.txt'));
  topicBranch.commit({ 'my file.txt': '1\n' }, 'Add');
  const { out } = await open('--dry-run');

  assertIncludes(
    out,
    '- [Issue #12](https://github.com/me/tool/issues/12)',
    `(https://github.com/me/tool/blob/${BRANCH}/my%20file.txt)`,
    NO_REASON,
  );
  assert.ok(!out.includes('/gone.txt)'));
});

test('pipes and backslashes do not break the table', async () => {
  topicBranch.commit({ 'version.txt': 'a\\|b\n' }, 'Allow a\\|b and `c|d`');

  assertIncludes(
    (await open('--dry-run')).out,
    '|`version.txt` |`1.0` |<code>a&#92;&#124;b</code> |+1 / -1 lines |',
    '- Allow a\\\\&#124;b and <code>c&#124;d</code>\n',
  );
});

test('a rename shows both paths', async () => {
  topicBranch.git('mv', 'gone.txt', 'moved.txt');
  topicBranch.commit({}, 'Move');

  assertIncludes(
    (await open('--dry-run')).out,
    '|`moved.txt` |`gone.txt`<br />1 line |`moved.txt`<br />1 line |+0 / -0 lines |',
  );
});

test('private names are left out', async () => {
  topicBranch.commit({ 'app.py': 'class Client:\n    def _hidden(self):\n        pass\n' }, 'Add');

  assertIncludes((await open('--dry-run')).out, '|Adds `Client`<br />+3 / -0 lines |');
});

test('only known sections of the template are filled', async () => {
  const template = 'Hello\n\n## Summary\n\n<!-- example\n## Not a heading\n-->\n\n## Checklist\n\n- [ ] Tested\n';
  topicBranch.commit({ '.github/PULL_REQUEST_TEMPLATE.md': template }, 'Add');
  const { out } = await open('--dry-run');

  assertIncludes(out, 'Hello\n\n## Summary\n\n- Add\n', '## Checklist\n\n- [ ] Tested\n');
  assert.ok(!out.includes('Not a heading'));
  assert.ok(!out.includes('Overview'));
});

test('opening assigns the author', async () => {
  topicBranch.commit({ a: '1\n' }, 'Add');
  topicBranch.git('push', '--quiet', 'origin', BRANCH);
  const output = join(topicBranch.root, 'output');
  process.env.GITHUB_OUTPUT = output;

  assert.equal((await open()).out, 'Opened https://github.com/me/tool/pull/7\n');
  assert.deepEqual({ ...client.calls[1]?.[2], body: '' }, {
    title: '[service] Improve Login', head: BRANCH, base: 'master', draft: false, body: '',
  });
  assert.deepEqual(client.calls[2], ['post', 'repos/me/tool/issues/7/assignees', { assignees: ['octocat'] }]);
  assertIncludes(readFileSync(output, 'utf8'), 'created=true\nnumber=7\n');
});

test('an ignored assignee is reported', async () => {
  topicBranch.commit({ a: '1\n' }, 'Add');
  topicBranch.git('push', '--quiet', 'origin', BRANCH);
  const { status, err } = await open('--assignee', 'octocat', '--assignee', 'a-bot');

  assert.deepEqual([status, err], [0, 'Could not assign a-bot\n']);
});

test('an unpushed branch is not opened', async () => {
  topicBranch.commit({ a: '1\n' }, 'Add');
  const { status, err } = await open();

  assert.equal(status, 1);
  assertIncludes(err, `git push -u origin ${BRANCH}`);
  assert.deepEqual(client.calls.map(([verb]) => verb), ['get']);
});

test('an open pull request is only changed on request', async () => {
  topicBranch.commit({ a: '1\n' }, 'Add');
  topicBranch.git('push', '--quiet', 'origin', BRANCH);
  client = new FakeClient([{ number: 3, html_url: 'URL', title: 'T' }]);

  assert.equal((await open()).out, 'Already open: URL\n');
  assert.deepEqual(client.calls.map(([verb]) => verb), ['get']);
  assert.equal((await open('--update')).out, 'Updated the description of URL\n');
  assert.deepEqual(Object.keys(client.calls.at(-1)?.[2] ?? {}), ['body']);
});

test('a branch without changes opens nothing', async () => {
  const { status, out } = await open();

  assert.equal(status, 0);
  assertIncludes(out, 'has no changes against `master`');
  assert.deepEqual(client.calls, []);
});

test('the description can be written to a file', async () => {
  topicBranch.commit({ a: '1\n' }, 'Add');
  const path = join(topicBranch.root, 'body.md');
  const { out } = await open('--dry-run', '--body', path);

  assert.equal(out, `Title: [service] Improve Login\n\n${readFileSync(path, 'utf8')}`);
});

test('the base branch is refused', async () => {
  topicBranch.git('switch', '--quiet', 'master');
  const { status, err } = await open();

  assert.equal(status, 1);
  assertIncludes(err, '`master` is the base branch');
});

test('a branch name without a title needs one', async () => {
  topicBranch.git('switch', '--quiet', '--create', 'quick');
  topicBranch.commit({ a: '1\n' }, 'Add');

  assertIncludes((await open('--dry-run')).err, 'does not match the expected');
  assertIncludes((await open('--dry-run', '--title', 'Quick Fix')).out, 'Title: Quick Fix\n');
});
