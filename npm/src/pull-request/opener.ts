import { Application } from '../application.ts';
import type { API } from '../client.ts';
import { SpreenPrError } from '../error.ts';
import type { Repository } from '../repository.ts';
import type { Change } from './change.ts';
import { Description } from './description.ts';
import { Template } from './template.ts';

export interface PullRequest {
  number: number;
  html_url: string;
  title: string;
  user: { login: string };
}

export interface OpenerOptions {
  /** Defaults to the current branch. */
  head?: string;
  /** Defaults to the default branch. */
  base?: string;
  /** Defaults to the title derived from the branch name. */
  title?: string;
  /** Path of the template. */
  template?: string;
}

/** Opens the pull request of a pushed branch and assigns it. */
export class Opener {
  readonly head: string;
  readonly base: string;
  readonly #repository: Repository;
  readonly #template: string | undefined;
  #title: string | undefined;
  #body: string | undefined;
  #changes: Change[] | undefined;
  #from: string | undefined;
  #to: string | undefined;

  constructor(repository: Repository, { head, base, title, template }: OpenerOptions = {}) {
    this.#repository = repository;
    this.head = head ?? repository.branch;
    this.base = base ?? repository.defaultBranch;
    this.#title = title;
    this.#template = template;
    if (this.head === this.base) {
      throw new SpreenPrError(`\`${this.head}\` is the base branch; switch to a topic branch`);
    }
  }

  get title(): string {
    return (this.#title ??= Application.run({ branchName: this.head }));
  }

  get body(): string {
    return (this.#body ??= new Description({
      title: this.title,
      head: this.head,
      base: this.base,
      slug: this.#repository.slug,
      commits: this.#repository.commits(this.#start, this.#end),
      changes: this.#diff,
      sizes: (change) => [
        this.#repository.lineCount(this.#start, change.oldPath), this.#repository.lineCount(this.#end, change.path),
      ],
    }).render(Template.load(this.#repository, this.#template)));
  }

  get isChanged(): boolean {
    return this.#diff.length > 0;
  }

  /** The open pull request of the branch. */
  async existing(client: API): Promise<PullRequest | undefined> {
    const [owner] = this.#repository.slug.split('/');
    const query = new URLSearchParams({ state: 'open', head: `${owner}:${this.head}`, base: this.base });
    const pulls = await client.get(`repos/${this.#repository.slug}/pulls?${query.toString()}`) as PullRequest[];
    return pulls[0];
  }

  /** Without assignees, whoever opened the pull request is assigned. Returns the assignees GitHub ignored as well. */
  async open(
    client: API, { assignees = [], draft = false }: { assignees?: readonly string[]; draft?: boolean } = {},
  ): Promise<[pull: PullRequest, ignored: string[]]> {
    this.#ensurePushed();
    const { title, head, base, body } = this;
    const pull = await client.post(`repos/${this.#repository.slug}/pulls`, {
      title, head, base, body, draft,
    }) as PullRequest;
    return [pull, await this.#assign(client, pull.number, assignees.length > 0 ? assignees : [pull.user.login])];
  }

  async update(client: API, pull: PullRequest): Promise<void> {
    this.#ensurePushed();
    await client.patch(`repos/${this.#repository.slug}/pulls/${pull.number}`, { body: this.body });
  }

  get #diff(): Change[] {
    return (this.#changes ??= this.#repository.changes(this.#start, this.#end));
  }

  get #start(): string {
    return (this.#from ??= this.#repository.mergeBase(this.base, this.#end));
  }

  /** The checked-out commit when the branch is checked out, as in CI. */
  get #end(): string {
    return (this.#to ??= this.#isCurrent() ? this.#repository.headCommit : this.#headCommit());
  }

  #isCurrent(): boolean {
    try {
      return this.#repository.branch === this.head;
    } catch (error) {
      if (error instanceof SpreenPrError) return this.#repository.commit(this.head) === undefined;
      throw error;
    }
  }

  #headCommit(): string {
    const sha = this.#repository.commit(this.head);
    if (!sha) throw new SpreenPrError(`Branch \`${this.head}\` does not exist`);

    return sha;
  }

  #ensurePushed(): void {
    if (this.#repository.pushedCommit(this.head) === this.#end) return;

    throw new SpreenPrError(
      `\`${this.head}\` is not up to date on the remote; run \`git push -u origin ${this.head}\` first`,
    );
  }

  /** GitHub ignores users who cannot be assigned, so the answer is compared with the request. */
  async #assign(client: API, number: number, wanted: readonly string[]): Promise<string[]> {
    try {
      const answer = await client.post(`repos/${this.#repository.slug}/issues/${number}/assignees`, {
        assignees: wanted,
      }) as { assignees: { login: string }[] };
      const assigned = answer.assignees.map(({ login }) => login.toLowerCase());
      return wanted.filter((login) => !assigned.includes(login.toLowerCase()));
    } catch (error) {
      if (error instanceof SpreenPrError) return [...wanted];
      throw error;
    }
  }
}
