const CODE = /\.(?:rb|rake|py|js|jsx|mjs|cjs|ts|tsx|vue|go|rs|java|kt|php|cs|swift)$/;
const DEFINITION = new RegExp([
  /^\s*(?:(?:export|default|public|private|protected|static|async|abstract|final|pub)\s+)*/,
  /(?:def|class|module|function|interface|enum|struct|trait|func|fn)\s+/,
  /(?:self\.)?([A-Za-z]\w*(?:::\w+)*[?!]?)/,
].map(({ source }) => source).join(''));
const TEST = /(?:^|\/)(?:tests?|spec|__tests__)\/|(?:^|\/)test_[^/]+$|[._](?:test|spec)\.[^/]+$/;

export interface ChangeOptions {
  /** The letter git gives the change, such as `M`. */
  kind: string;
  path: string;
  oldPath: string;
  patch: string;
}

/** One file of the diff. */
export class Change {
  readonly kind: string;
  readonly path: string;
  readonly oldPath: string;
  readonly isBinary: boolean;
  readonly added: readonly string[];
  readonly removed: readonly string[];

  constructor({ kind, path, oldPath, patch }: ChangeOptions) {
    this.kind = kind;
    this.path = path;
    this.oldPath = oldPath;
    this.isBinary = /^(?:Binary files |GIT binary patch)/m.test(patch);
    const lines = hunks(patch);
    this.added = lines.filter((line) => line.startsWith('+')).map((line) => line.slice(1));
    this.removed = lines.filter((line) => line.startsWith('-')).map((line) => line.slice(1));
  }

  get isTest(): boolean {
    return TEST.test(this.path);
  }

  get isAdded(): boolean {
    return this.kind === 'A' || this.kind === 'C';
  }

  get isDeleted(): boolean {
    return this.kind === 'D';
  }

  get isRenamed(): boolean {
    return this.kind === 'R';
  }

  /**
   * The names defined on both sides are the ones whose definition changed.
   * Names with a leading underscore are private and left out.
   */
  get definitions(): Record<string, string[]> {
    if (!CODE.test(this.path)) return {};

    const [after, before] = [namesIn(this.added), namesIn(this.removed)];
    const all = {
      Adds: after.filter((name) => !before.includes(name)),
      Changes: after.filter((name) => before.includes(name)),
      Removes: before.filter((name) => !after.includes(name)),
    };
    return Object.fromEntries(Object.entries(all).filter(([, names]) => names.length > 0));
  }
}

/** The changed lines, without the file headers before the first hunk. */
function hunks(patch: string): string[] {
  const lines = patch.split(/\r?\n/);
  const start = lines.findIndex((line) => line.startsWith('@@'));
  return start < 0 ? [] : lines.slice(start);
}

function namesIn(lines: readonly string[]): string[] {
  return [...new Set(lines.flatMap((line) => DEFINITION.exec(line)?.[1] ?? []))];
}
