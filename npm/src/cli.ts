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
  static start(argv: readonly string[] = process.argv.slice(2), streams: Streams = process): number {
    return new CLI(argv, streams).run();
  }

  constructor(argv: readonly string[], streams: Streams = process) {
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
      .on('--format FORMAT', `Output format (${FORMATS.join(' or ')}, default: text)`, (value) => {
        this.#format = value;
      }, FORMATS)
      .on('--version', 'Print the version', () => { this.#action = () => `${VERSION}\n`; })
      .on('-h, --help', 'Print this help', () => { this.#action = () => parser.toString(); });
  }
}

/** Empty when git is missing or no branch is checked out. */
function currentGitBranch(): string {
  const { error, stdout } = spawnSync('git', ['branch', '--show-current'], { encoding: 'utf8' });
  return error ? '' : stdout.trim();
}
