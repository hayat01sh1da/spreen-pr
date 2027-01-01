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
  /** The arguments after the name of the command. */
  argv: readonly string[];
  client: API;
}

/** Command line interface behind the `pr-open` executable. */
export class CLI {
  readonly #argv: readonly string[];
  readonly #client: API;
  readonly #streams: Streams;
  readonly #parser: OptionParser;
  readonly #options: Omit<OpenerOptions, 'repository'> = {};
  readonly #assignees: string[] = [];
  #draft = false;
  #update = false;
  #dryRun = false;
  #output: string | undefined;
  #action = (): Promise<void> | void => this.#openPullRequest();

  /** Returns the exit status. */
  static start(options: Partial<CLIOptions> = {}): Promise<number> {
    return new CLI(options).run();
  }

  constructor(options: Partial<CLIOptions> = {}) {
    this.#argv = options.argv ?? process.argv.slice(2);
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
    const opener = new Opener({ repository: new Repository(), ...this.#options });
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
    const [pull, ignored] = await opener.open({ client: this.#client, assignees: this.#assignees, draft: this.#draft });
    this.#print(`Opened ${pull.html_url}`);
    if (ignored.length > 0) this.#streams.stderr.write(`Could not assign ${ignored.join(', ')}\n`);
    writeOutputs({ created: true, number: pull.number, url: pull.html_url, title: opener.title });
  }

  async #keep(opener: Opener, pull: PullRequest): Promise<void> {
    if (this.#update) await opener.update({ client: this.#client, pull });
    this.#print(`${this.#update ? 'Updated the description of' : 'Already open:'} ${pull.html_url}`);
    writeOutputs({ created: false, number: pull.number, url: pull.html_url, title: pull.title });
  }

  #print(text: string): void {
    this.#streams.stdout.write(`${text}\n`);
  }

  #createParser(): OptionParser {
    const parser = new OptionParser('Usage: pr-open [options]');
    return parser
      .on({
        flag: '--base BRANCH',
        description: 'Branch to merge into (default: the default branch)',
        handler: (value) => { this.#options.base = value; },
      })
      .on({
        flag: '--head BRANCH',
        description: 'Topic branch (default: the current branch)',
        handler: (value) => { this.#options.head = value; },
      })
      .on({
        flag: '--title TITLE',
        description: 'Title (default: derived from the branch name)',
        handler: (value) => { this.#options.title = value; },
      })
      .on({
        flag: '--template PATH',
        description: 'Template (default: .github/PULL_REQUEST_TEMPLATE.md)',
        handler: (value) => { this.#options.template = value; },
      })
      .on({
        flag: '--assignee LOGIN',
        description: 'User to assign, repeatable (default: the author)',
        handler: (value) => { this.#assignees.push(value); },
      })
      .on({
        flag: '--draft',
        description: 'Open the pull request as a draft',
        handler: () => { this.#draft = true; },
      })
      .on({
        flag: '--update',
        description: 'Rewrite the description when the pull request is already open',
        handler: () => { this.#update = true; },
      })
      .on({
        flag: '--body PATH',
        description: 'Also write the description to PATH',
        handler: (value) => { this.#output = value; },
      })
      .on({
        flag: '--dry-run',
        description: 'Print the title and the description without opening anything',
        handler: () => { this.#dryRun = true; },
      })
      .on({
        flag: '--version',
        description: 'Print the version',
        handler: () => { this.#action = () => { this.#print(VERSION); }; },
      })
      .on({
        flag: '-h, --help',
        description: 'Print this help',
        handler: () => { this.#action = () => { this.#streams.stdout.write(parser.toString()); }; },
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
