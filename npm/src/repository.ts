import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { SpreenPrError } from './error.ts';
import { Change } from './pull-request/change.ts';
import { linesOf } from './text.ts';

export interface Commit {
  subject: string;
  body: string;
  files: string[];
}

/** The git repository the pull request is opened from. Only reads: it never commits or pushes. */
export class Repository {
  readonly root: string;

  constructor(root = '.') {
    this.root = root;
  }

  get branch(): string {
    const name = this.#git('branch', '--show-current').trim();
    if (!name) throw new SpreenPrError('No branch is checked out; pass --head BRANCH');

    return name;
  }

  /** The default branch of the remote, as far as the clone knows it. */
  get defaultBranch(): string {
    const head = this.#try('symbolic-ref', '--short', 'refs/remotes/origin/HEAD').trim();
    const name = head.replace(/^origin\//, '') || ['master', 'main'].find((each) => this.commit(each));
    if (!name) throw new SpreenPrError('The base branch could not be detected; pass --base BRANCH');

    return name;
  }

  /** `owner/name` on GitHub. */
  get slug(): string {
    if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;

    const url = this.#try('remote', 'get-url', 'origin').trim();
    const slug = /[:/]([^/:]+\/[^/]+?)(?:\.git)?\/?$/.exec(url)?.[1];
    if (!slug) throw new SpreenPrError('The GitHub repository could not be read from the remote `origin`');

    return slug;
  }

  /** The commit of a branch, the remote copy first. */
  commit(name: string): string | undefined {
    return [`refs/remotes/origin/${name}`, `refs/heads/${name}`]
      .map((ref) => this.#try('rev-parse', '--verify', '--quiet', `${ref}^{commit}`).trim()).find(Boolean);
  }

  get headCommit(): string {
    return this.#git('rev-parse', '--verify', 'HEAD').trim();
  }

  /** What the remote has for the branch right now, undefined when it is not pushed. */
  pushedCommit(name: string): string | undefined {
    return /^\w+/.exec(this.#git('ls-remote', 'origin', `refs/heads/${name}`))?.[0];
  }

  /** The commit both branches have in common. */
  mergeBase({ base, head }: { base: string; head: string }): string {
    const sha = this.commit(base);
    const common = sha && this.#try('merge-base', sha, head).trim();
    if (common) return common;

    throw new SpreenPrError(
      `No common history with \`${base}\`; fetch it first (actions/checkout needs fetch-depth: 0)`,
    );
  }

  commits({ from, to }: { from: string; to: string }): Commit[] {
    const log = this.#git('log', '--reverse', '--no-merges', '--format=%H%x1f%s%x1f%b%x1e', `${from}..${to}`);
    return log.split('\x1e').map((entry) => entry.trim()).filter(Boolean).map((entry) => {
      const [sha = '', subject = '', ...body] = entry.split('\x1f');
      const files = this.#git('diff-tree', '--no-commit-id', '--root', '--name-only', '-r', '-z', sha);
      return { subject, body: body.join('\x1f').trim(), files: files.split('\0').filter(Boolean) };
    });
  }

  changes({ from, to }: { from: string; to: string }): Change[] {
    const range = ['-M', '--no-ext-diff', '--no-textconv', '--no-color', '--submodule=short', from, to];
    const status = this.#git('diff', '--name-status', '-z', ...range).split('\0');
    const patches = this.#git('diff', '--unified=0', ...range).split(/(?<=^|\n)diff --git /).slice(1);
    return patches.map((patch) => {
      const kind = status.shift()?.[0] ?? '';
      const oldPath = status.shift() ?? '';
      const path = kind === 'R' || kind === 'C' ? status.shift() ?? '' : oldPath;
      return new Change({ kind, path, oldPath, patch });
    });
  }

  /** The number of lines a file has in a commit. */
  lineCount({ commit, path }: { commit: string; path: string }): number {
    return linesOf(this.#try('show', `${commit}:${path}`)).length;
  }

  /** The text of a file, undefined when it is missing. */
  read(path: string): string | undefined {
    const full = resolve(this.root, path);
    if (!statSync(full, { throwIfNoEntry: false })?.isFile()) return undefined;

    return readFileSync(full, 'utf8').replaceAll('\r\n', '\n');
  }

  #git(...args: string[]): string {
    const { error, status, stdout, stderr } = spawnSync('git', ['-C', this.root, ...args], {
      encoding: 'utf8', maxBuffer: Infinity,
    });
    if (error) throw new SpreenPrError('git is not installed');
    if (status !== 0) throw new SpreenPrError(`git ${args[0]}: ${stderr.trim()}`);

    return stdout;
  }

  /** Empty when the command fails. */
  #try(...args: string[]): string {
    try {
      return this.#git(...args);
    } catch (error) {
      if (error instanceof SpreenPrError) return '';
      throw error;
    }
  }
}
