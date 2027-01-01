import { first } from './text.ts';

const CELL_LIMIT = 120;

/** Markdown fragments the description is made of. */
export function table({ headings, rows }: {
  headings: readonly string[]; rows: readonly (readonly string[])[];
}): string {
  const line = (cells: readonly string[]): string => `|${cells.join(' |')} |\n`;
  return `${line(headings)}|${':-|'.repeat(headings.length)}\n${rows.map(line).join('')}`;
}

/**
 * A code span that survives backticks and pipes. Inside a table no escape
 * keeps every pipe intact, so text with one is spelled out in HTML.
 */
export function code(content: string): string {
  const all = content.trim();
  const shown = first({ text: all, count: CELL_LIMIT });
  const text = shown === all ? all : `${shown}…`;
  if (text.includes('|')) return `<code>${text.replace(/[^\w \t]/gu, (char) => `&#${char.codePointAt(0)};`)}</code>`;

  const fence = '`'.repeat(Math.max(0, ...(text.match(/`+/g) ?? []).map(({ length }) => length)) + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

/**
 * Text from a commit message: no table breaks, no HTML and no mentions, so
 * that `@types/node` does not notify anybody.
 */
export function plain(text: string): string {
  return text.split(/(`[^`]*`)/).map((part) => {
    if (part.startsWith('`') && part.length > 1) return part.includes('|') ? code(part.slice(1, -1)) : part;

    return part.replaceAll('\\', '\\\\').replaceAll('<', '&lt;').replaceAll('|', '&#124;')
      .replace(/@(?=\w)/g, '@<!-- -->');
  }).join('');
}

/** One sentence per line, each ending with a Markdown line break. */
export function prose(paragraph: string): string {
  const text = paragraph.split(/[ \t\r\n\f\v]+/).filter(Boolean).join(' ');
  return text.split(/(?<=[.!?]) (?=[A-Z`"([*])|(?<=。)/).map((sentence) => sentence.trim()).filter(Boolean)
    .map((sentence) => `${sentence}  \n`).join('');
}

export function plural({ count, noun }: { count: number; noun: string }): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
