import { spawnSync } from 'node:child_process';
import { Application } from './application.ts';
import { SpreenPrError } from './error.ts';
import { OptionParser, ParseError } from './option-parser.ts';
import type { Streams } from './streams.ts';
import { VERSION } from './version.ts';

const FORMATS = ['text', 'json'] as const;

/**
 * Command line interface behind the `pr-title` executable:
 * `pr-title [BRANCH_NAME] [--format text|json]`.
 */
export class CLI {
  readonly #argv: readonly string[];
  readonly #streams: Streams;
  readonly #parser: OptionParser;
  #format = 'text';
  #action: (branchName?: string) => string = (branchName) => this.#title(branchName);

  /** Returns the exit status. */
  static start({ argv = process.argv.slice(2), streams = process }: {
    argv?: readonly string[]; streams?: Streams;
  } = {}): number {
    return new CLI({ argv, streams }).run();
  }

  constructor({ argv, streams = process }: { argv: readonly string[]; streams?: Streams }) {
    this.#argv = argv;
    this.#streams = streams;
    this.#parser = this.#createParser();
  }

  run(): number {
    try {
      const [branchName] = this.#parser.parse(this.#argv);
      this.#streams.stdout.write(this.#action(branchName));
      return 0;
    } catch (error) {
      if (error instanceof SpreenPrError || error instanceof ParseError) {
        this.#streams.stderr.write(`${error.message}\n`);
        return 1;
      }
      throw error;
    }
  }

  #title(branchName = currentGitBranch()): string {
    if (!branchName) {
      throw new SpreenPrError('No branch name given and the current git branch could not be detected');
    }
    const application = new Application({ branchName });
    return `${this.#format === 'json' ? JSON.stringify(application) : application.title}\n`;
  }

  #createParser(): OptionParser {
    const parser = new OptionParser('Usage: pr-title [BRANCH_NAME] [options]');
    return parser
      .on({
        flag: '--format FORMAT',
        description: `Output format (${FORMATS.join(' or ')}, default: text)`,
        values: FORMATS,
        handler: (value) => { this.#format = value; },
      })
      .on({
        flag: '--version',
        description: 'Print the version',
        handler: () => { this.#action = () => `${VERSION}\n`; },
      })
      .on({
        flag: '-h, --help',
        description: 'Print this help',
        handler: () => { this.#action = () => parser.toString(); },
      });
  }
}

/** Empty when git is missing or no branch is checked out. */
function currentGitBranch(): string {
  const { error, stdout } = spawnSync('git', ['branch', '--show-current'], { encoding: 'utf8' });
  return error ? '' : stdout.trim();
}
