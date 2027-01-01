import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach } from 'node:test';
import type { API } from '../src/client.ts';

export const BRANCH = 'me/issue-12/service/improve-login';

/** Collects what is written to it. */
export class StringOutput {
  text = '';

  write(text: string): void {
    this.text += text;
  }
}

type Call = [verb: string, path: string, payload?: Record<string, unknown>];

/** Answers like the GitHub API and remembers what it was asked. */
export class FakeClient implements API {
  readonly calls: Call[] = [];
  readonly #openPulls: unknown[];
  readonly #assignable = ['octocat'];

  constructor(openPulls: unknown[] = []) {
    this.#openPulls = openPulls;
  }

  get(path: string): Promise<unknown> {
    this.calls.push(['get', path]);
    return Promise.resolve(this.#openPulls);
  }

  post({ path, payload }: { path: string; payload: Record<string, unknown> }): Promise<unknown> {
    this.calls.push(['post', path, payload]);
    if (path.endsWith('/assignees')) {
      const wanted = payload.assignees as string[];
      return Promise.resolve({
        assignees: wanted.filter((login) => this.#assignable.includes(login)).map((login) => ({ login })),
      });
    }
    return Promise.resolve({
      number: 7, html_url: 'https://github.com/me/tool/pull/7', user: { login: 'octocat' },
    });
  }

  patch({ path, payload }: { path: string; payload: Record<string, unknown> }): Promise<unknown> {
    this.calls.push(['patch', path, payload]);
    return Promise.resolve({});
  }
}

/** A pushed topic branch next to its remote, made anew for each test. */
export class TopicBranch {
  root = '';
  work = '';

  constructor() {
    const start = process.cwd();
    beforeEach(() => {
      for (const name of ['GITHUB_REPOSITORY', 'GITHUB_OUTPUT', 'GITHUB_SERVER_URL', 'GITHUB_API_URL']) {
        Reflect.deleteProperty(process.env, name);
      }
      this.root = mkdtempSync(join(tmpdir(), 'spreen-pr-'));
      this.work = join(this.root, 'work');
      const remote = join(this.root, 'me', 'tool.git');
      execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=master', remote]);
      execFileSync('git', ['init', '--quiet', '--initial-branch=master', this.work]);
      this.git('remote', 'add', 'origin', remote);
      this.commit({ 'lib/login.rb': 'def old\nend\n', 'version.txt': '1.0\n', 'gone.txt': 'x\n' }, 'Start');
      this.git('push', '--quiet', 'origin', 'master');
      this.git('switch', '--quiet', '--create', BRANCH);
      process.chdir(this.work);
    });
    afterEach(() => {
      process.chdir(start);
      rmSync(this.root, { recursive: true, force: true });
    });
  }

  commit(files: Record<string, string>, message: string): void {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(this.work, path)), { recursive: true });
      writeFileSync(join(this.work, path), content);
    }
    this.git('add', '--all');
    this.git(
      '-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
      'commit', '--quiet', '--message', message,
    );
  }

  git(...args: string[]): void {
    execFileSync('git', ['-C', this.work, ...args]);
  }
}
