import { code, plain, plural } from '../markdown.ts';
import type { Commit } from '../repository.ts';
import type { Change } from './change.ts';

const NAME_LIMIT = 5;
const SUBJECT_LIMIT = 3;

/** Counts the lines of a file before and after a change. */
export type Sizes = (change: Change) => [before: number, after: number];

/** The cells of one row of the table of changes. */
export function rowOf({ change, commits, sizes }: {
  change: Change; commits: readonly Commit[]; sizes: Sizes;
}): string[] {
  return [code(change.path), ...sides(change, sizes), details(change, commits)];
}

/** The file before and after the change. */
function sides(change: Change, sizes: Sizes): string[] {
  if (change.isAdded) return ['-', 'New file'];
  if (change.isDeleted) return ['Existing file', 'Removed'];

  const paths = change.isRenamed ? [code(change.oldPath), code(change.path)] : ['', ''];
  const contents = change.isBinary
    ? ['', ''] : quoted(change) ?? sizes(change).map((count) => plural({ count, noun: 'line' }));
  return paths.map((path, index) => [path, contents[index]].filter(Boolean).join('<br />') || '-');
}

/** A change of one or two lines is quoted, a larger one is measured. */
function quoted({ added, removed }: Change): string[] | undefined {
  if (added.length !== removed.length || added.length < 1 || added.length > 2) return undefined;
  if ([...added, ...removed].some((line) => line.trim() === '')) return undefined;

  return [removed, added].map((lines) => [...new Set(lines.map(code))].join('<br />'));
}

function details(change: Change, commits: readonly Commit[]): string {
  return [
    ...Object.entries(change.definitions).map(([verb, names]) => `${verb} ${listing(names)}`),
    ...(commits.length > 1 ? subjects(change, commits) : []),
    change.isBinary ? 'Binary file' : `+${change.added.length} / -${change.removed.length} lines`,
  ].join('<br />');
}

function listing(names: readonly string[]): string {
  const shown = names.slice(0, NAME_LIMIT).map((name) => `\`${name}\``).join(', ');
  return names.length > NAME_LIMIT ? `${shown} and ${names.length - NAME_LIMIT} more` : shown;
}

function subjects({ path, oldPath }: Change, commits: readonly Commit[]): string[] {
  const touching = commits.filter(({ files }) => files.includes(path) || files.includes(oldPath));
  return [...new Set(touching.map(({ subject }) => plain(subject)))].slice(0, SUBJECT_LIMIT);
}
