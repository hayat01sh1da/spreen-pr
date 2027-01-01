import { plain, plural, prose, table } from '../markdown.ts';
import type { Commit } from '../repository.ts';
import { first } from '../text.ts';
import type { Change } from './change.ts';
import { rowOf } from './row.ts';
import type { Sizes } from './row.ts';
import type { Template } from './template.ts';

const ROW_LIMIT = 50;
const COMMIT_LIMIT = 5;
const REFERENCE_LIMIT = 20;
const PROSE_LIMIT = 4_000;
const BODY_LIMIT = 65_000; // GitHub accepts 65,536 characters
const TRAILER = /^(?:[\w-]+-by: |🤖 )/i;
const LIST = /^\s*(?:[-*+]|\d+\.)\s|^ {4}/;

export const NO_REASON = '<!-- Explain why this change is needed: no commit message says so. -->';

export interface DescriptionOptions {
  title: string;
  head: string;
  base: string;
  slug: string;
  commits: readonly Commit[];
  changes: readonly Change[];
  sizes: Sizes;
}

/**
 * Writes the description from what git knows: the commits say why, the diff
 * says what. A reason nobody wrote down is left as a comment.
 */
export class Description {
  readonly #title: string;
  readonly #head: string;
  readonly #base: string;
  readonly #slug: string;
  readonly #commits: readonly Commit[];
  readonly #changes: readonly Change[];
  readonly #sizes: Sizes;

  constructor({ title, head, base, slug, commits, changes, sizes }: DescriptionOptions) {
    this.#title = title;
    this.#head = head;
    this.#base = base;
    this.#slug = slug;
    this.#commits = commits;
    this.#changes = changes;
    this.#sizes = sizes;
  }

  render(template: Template): string {
    const body = template.fill({
      overview: this.#overview(), changes: this.#table(), summary: this.#summary(), references: this.#references(),
    });
    const shown = first({ text: body, count: BODY_LIMIT });
    return shown === body ? body : `${shown}\n\n…\n`;
  }

  #overview(): string {
    const topic = plain(this.#title.replace(/^(?:\[[^\]]*\])+\s*/, ''));
    const count = plural({ count: this.#commits.length, noun: 'commit' });
    const lead = `**${topic}**: ${count} from \`${this.#head}\` into \`${this.#base}\`.  \n`;
    return `${lead}\n${this.#reasons() || NO_REASON}`;
  }

  /** The bodies of the commit messages, without their trailers. */
  #reasons(): string {
    const paragraphs = this.#commits.flatMap(({ body }) => body.split(/\n{2,}/)).map(paragraphOf).filter(Boolean);
    let length = 0;
    const end = [...new Set(paragraphs)].findIndex((text) => (length += Array.from(text).length) > PROSE_LIMIT);
    return [...new Set(paragraphs)].slice(0, end < 0 ? undefined : end).join('\n');
  }

  #table(): string {
    const rows = this.#changes.slice(0, ROW_LIMIT)
      .map((change) => rowOf({ change, commits: this.#commits, sizes: this.#sizes }));
    const rest = this.#changes.slice(ROW_LIMIT);
    if (rest.length > 0) rows.push([plural({ count: rest.length, noun: 'more file' }), '-', '-', totals(rest)]);
    return table({ headings: ['Files', 'Before', 'After', 'Changes & Differences'], rows });
  }

  #summary(): string {
    const more = this.#commits.length - COMMIT_LIMIT;
    const tests = this.#changes.filter(({ isTest }) => isTest).length;
    return [
      ...this.#commits.slice(0, COMMIT_LIMIT).map(({ subject }) => plain(subject)),
      ...(more > 0 ? [plural({ count: more, noun: 'more commit' })] : []),
      `${plural({ count: this.#changes.length, noun: 'file' })} changed (${this.#kinds()}), ${totals(this.#changes)}`,
      tests === 0 ? 'No test files are changed' : `${plural({ count: tests, noun: 'test file' })} changed`,
    ].map((line) => `- ${line}\n`).join('');
  }

  #kinds(): string {
    const added = this.#changes.filter(({ isAdded }) => isAdded).length;
    const renamed = this.#changes.filter(({ isRenamed }) => isRenamed).length;
    const removed = this.#changes.filter(({ isDeleted }) => isDeleted).length;
    const modified = this.#changes.length - added - renamed - removed;
    return Object.entries({ added, renamed, removed, modified }).filter(([, count]) => count > 0)
      .map(([kind, count]) => `${count} ${kind}`).join(', ');
  }

  #references(): string {
    const root = `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${this.#slug}`;
    const issue = this.#issue();
    const files = this.#changes.filter(({ isDeleted }) => !isDeleted).slice(0, REFERENCE_LIMIT).map(({ path }) => {
      const label = path.replace(/[\\[\]_*]/g, (char) => `\\${char}`);
      return `- [${label}](${root}/blob/${encode(this.#head)}/${encode(path)})\n`;
    });
    return [
      ...(issue ? [`- [Issue #${issue}](${root}/issues/${issue})\n`] : []),
      ...files,
      `- [All changes](${root}/compare/${encode(this.#base)}...${encode(this.#head)})\n`,
    ].join('');
  }

  /** The issue number in a branch such as `user/issue-89/service/topic`. */
  #issue(): string | undefined {
    const segments = this.#head.split('/').slice(0, -1);
    return segments.map((segment) => /^(?:issues?[-_]?)?#?(\d+)$/i.exec(segment)?.[1]).find(Boolean);
  }
}

/** Empty when the paragraph holds nothing but trailers. */
function paragraphOf(text: string): string {
  const lines = text.split(/\r?\n/).filter((line) => !TRAILER.test(line));
  if (lines.every((line) => line.trim() === '')) return '';
  if (lines.some((line) => LIST.test(line))) return `${lines.map(plain).join('\n')}\n`;

  return prose(plain(lines.map((line) => line.trim()).join(' ')));
}

function totals(changes: readonly Change[]): string {
  const added = changes.reduce((sum, change) => sum + change.added.length, 0);
  const removed = changes.reduce((sum, change) => sum + change.removed.length, 0);
  return `+${added} / -${removed} lines`;
}

function encode(path: string): string {
  return path.split('/').map((segment) => encodeURIComponent(segment).replace(/[!'()*]/g, (char) => (
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  ))).join('/');
}
