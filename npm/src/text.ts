/** The lines of a text, each with its line break. */
export function linesOf(text: string): string[] {
  return text === '' ? [] : text.split(/(?<=\n)/);
}

/** The first characters of a text, counted the way people count them, not in UTF-16 units. */
export function first({ text, count }: { text: string; count: number }): string {
  return Array.from(text).slice(0, count).join('');
}
