import { appendFileSync, writeFileSync } from 'node:fs';
import { Client } from '../client.ts';
import type { API } from '../client.ts';
import { SpreenPrError } from '../error.ts';
import { OptionParser, ParseError } from '../option-parser.ts';
import { Repository } from '../repository.ts';
import type { Streams } from '../streams.ts';
import { isSystemError } from '../system-error.ts';
import { VERSION } from '../version.ts';
import { Opener } from './opener.ts';
import type { OpenerOptions, PullRequest } from './opener.ts';

export interface CLIOptions extends Streams {
  client: API;
}

/** Command line interface behind the `pr-open` executable. */
export class CLI {
  readonly #argv: readonly string[];
  readonly #client: API;
  readonly #streams: Streams;
  readonly #parser: OptionParser;
  readonly #options: OpenerOptions = {};
  readonly #assignees: string[] = [];
  #draft = false;
  #update = false;
  #dryRun = false;
  #output: string | undefined;
  #action = (): Promise<void> | void => this.#openPullRequest();

  /** Returns the exit status. */
  static start(argv: readonly string[] = process.argv.slice(2), options: Partial<CLIOptions> = {}): Promise<number> {
    return new CLI(argv, options).run();
  }

  constructor(argv: readonly string[], options: Partial<CLIOptions> = {}) {
    this.#argv = argv;
    this.#client = options.client ?? new Client();
    this.#streams = { stdout: options.stdout ?? process.stdout, stderr: options.stderr ?? process.stderr };
    this.#parser = this.#createParser();
  }

  async run(): Promise<number> {
    try {
      const rest = this.#parser.parse(this.#argv);
      if (rest.length > 0) throw new SpreenPrError(`Unexpected arguments: ${rest.join(' ')}`);

      await this.#action();
      return 0;
    } catch (error) {
      if (error instanceof SpreenPrError || error instanceof ParseError || isSystemError(error)) {
        this.#streams.stderr.write(`${error.message}\n`);
        return 1;
      }
      throw error;
    }
  }

  async #openPullRequest(): Promise<void> {
    const opener = new Opener(new Repository(), this.#options);
    if (!opener.isChanged) {
      this.#print(`\`${opener.head}\` has no changes against \`${opener.base}\`.`);
      writeOutputs({ created: false });
      return;
    }
    if (this.#output) writeFileSync(this.#output, opener.body);
    if (this.#dryRun) {
      this.#print(`Title: ${opener.title}\n\n${opener.body.trimEnd()}`);
      return;
    }
    const pull = await opener.existing(this.#client);
    await (pull ? this.#keep(opener, pull) : this.#create(opener));
  }

  async #create(opener: Opener): Promise<void> {
    const [pull, ignored] = await opener.open(this.#client, { assignees: this.#assignees, draft: this.#draft });
    this.#print(`Opened ${pull.html_url}`);
    if (ignored.length > 0) this.#streams.stderr.write(`Could not assign ${ignored.join(', ')}\n`);
    writeOutputs({ created: true, number: pull.number, url: pull.html_url, title: opener.title });
  }

  async #keep(opener: Opener, pull: PullRequest): Promise<void> {
    if (this.#update) await opener.update(this.#client, pull);
    this.#print(`${this.#update ? 'Updated the description of' : 'Already open:'} ${pull.html_url}`);
    writeOutputs({ created: false, number: pull.number, url: pull.html_url, title: pull.title });
  }

  #print(text: string): void {
    this.#streams.stdout.write(`${text}\n`);
  }

  #createParser(): OptionParser {
    const parser = new OptionParser('Usage: pr-open [options]');
    return parser
      .on('--base BRANCH', 'Branch to merge into (default: the default branch)', (value) => {
        this.#options.base = value;
      })
      .on('--head BRANCH', 'Topic branch (default: the current branch)', (value) => { this.#options.head = value; })
      .on('--title TITLE', 'Title (default: derived from the branch name)', (value) => { this.#options.title = value; })
      .on('--template PATH', 'Template (default: .github/PULL_REQUEST_TEMPLATE.md)', (value) => {
        this.#options.template = value;
      })
      .on('--assignee LOGIN', 'User to assign, repeatable (default: the author)', (value) => {
        this.#assignees.push(value);
      })
      .on('--draft', 'Open the pull request as a draft', () => { this.#draft = true; })
      .on('--update', 'Rewrite the description when the pull request is already open', () => { this.#update = true; })
      .on('--body PATH', 'Also write the description to PATH', (value) => { this.#output = value; })
      .on('--dry-run', 'Print the title and the description without opening anything', () => { this.#dryRun = true; })
      .on('--version', 'Print the version', () => { this.#action = () => { this.#print(VERSION); }; })
      .on('-h, --help', 'Print this help', () => {
        this.#action = () => { this.#streams.stdout.write(parser.toString()); };
      });
  }
}

/** Step outputs for the workflow that runs the command. */
function writeOutputs(outputs: Record<string, string | number | boolean>): void {
  const path = process.env.GITHUB_OUTPUT;
  if (!path) return;

  const lines = Object.entries(outputs).map(([key, value]) => `${key}=${String(value).replace(/[\r\n]+/g, ' ')}\n`);
  appendFileSync(path, lines.join(''));
}
