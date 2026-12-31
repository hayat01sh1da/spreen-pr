import { SpreenPrError } from './error.ts';

const EXPECTED_SHAPE = '{user}/{issue}/{category}/{summary}';

/**
 * Derives a pull request title and labels from a topic branch name shaped
 * `{user}/{issue}/{category}/{summary}`, with the hotfix special case
 * `{user}/{issue}/hotfix/{category}/{summary}`.
 */
export class Application {
  readonly labels: readonly string[];
  readonly topic: string;

  static run({ branchName }: { branchName: string }): string {
    return new Application({ branchName }).title;
  }

  constructor({ branchName }: { branchName: string }) {
    const segments = branchName.replace(/\/$/, '').split('/');
    const [parent, category, summary] = segments.slice(-3);
    if (!parent || !category || !summary || segments.includes('')) {
      throw new SpreenPrError(`Branch name \`${branchName}\` does not match the expected \`${EXPECTED_SHAPE}\` shape`);
    }
    this.labels = parent === 'hotfix' ? [capitalize(parent), category] : [category];
    this.topic = summary.split(/[-_]/).map(capitalize).join(' ').trimEnd();
  }

  get title(): string {
    return `${this.labels.map((label) => `[${label}]`).join('')} ${this.topic}`;
  }

  toJSON(): { title: string; labels: readonly string[] } {
    return { title: this.title, labels: this.labels };
  }
}

function capitalize(word: string): string {
  const [first = '', ...rest] = word;
  return `${first.toUpperCase()}${rest.join('').toLowerCase()}`;
}
