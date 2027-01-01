import { SpreenPrError } from '../error.ts';
import type { Repository } from '../repository.ts';
import { linesOf } from '../text.ts';

const PATHS = [
  '.github/PULL_REQUEST_TEMPLATE.md', '.github/pull_request_template.md',
  'PULL_REQUEST_TEMPLATE.md', 'pull_request_template.md',
  'docs/PULL_REQUEST_TEMPLATE.md', 'docs/pull_request_template.md',
];

const DEFAULT = `## 1. Overview

## 2. Key Changes & Differences

## 3. Summary

## 4. References
`;

const SECTIONS = {
  overview: /overview|description|purpose|background/i,
  changes: /change|difference/i,
  summary: /summary/i,
  references: /reference|link/i,
};

type Section = keyof typeof SECTIONS;

export type Contents = Record<Section, string>;

/**
 * A pull request template, split at its `##` headings. A section the tool
 * knows by its heading is filled in; every other part stays as written.
 */
export class Template {
  readonly #text: string;

  static load({ repository, path }: { repository: Repository; path?: string | undefined }): Template {
    if (path === undefined) {
      return new Template(PATHS.map((name) => repository.read(name)).find((text) => text !== undefined) ?? DEFAULT);
    }
    const text = repository.read(path);
    if (text === undefined) throw new SpreenPrError(`Template \`${path}\` does not exist`);

    return new Template(text);
  }

  constructor(text: string) {
    this.#text = text;
  }

  fill(contents: Contents): string {
    const left = new Set(Object.keys(SECTIONS) as Section[]);
    const filled = this.#parts().map(([heading, body]) => {
      const key = [...left].find((name) => heading && SECTIONS[name].test(heading));
      if (!key) return `${heading}${body}`;

      left.delete(key);
      return `${heading.trimEnd()}\n\n${contents[key].replace(/\n$/, '')}\n\n`;
    });
    return `${filled.join('').trimEnd()}\n`;
  }

  /** Heading and body pairs. Headings inside comments and code blocks do not count. */
  #parts(): [heading: string, body: string][] {
    let current: [string, string] = ['', ''];
    const found = [current];
    let comment = false;
    let fence = false;
    for (const line of linesOf(this.#text)) {
      if (!comment && /^\s*(?:```|~~~)/.test(line)) fence = !fence;
      if (!comment && !fence && /^##\s/.test(line)) {
        current = [line, ''];
        found.push(current);
      } else {
        current[1] += line;
      }
      if (!fence) comment = staysInComment(line, comment);
    }
    return found;
  }
}

function staysInComment(line: string, comment: boolean): boolean {
  const [opening, closing] = [line.lastIndexOf('<!--'), line.lastIndexOf('-->')];
  return opening === closing ? comment : opening > closing;
}
