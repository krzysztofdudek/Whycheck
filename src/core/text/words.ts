export function flat(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function cut(text: string, most: number): string {
  return text.length <= most ? text : `${text.slice(0, most - 1)}…`;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, swap));
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

export function nearest(name: string, names: readonly string[], most: number): string[] {
  return names
    .map((other) => ({ other, far: distance(name.toLowerCase(), other.toLowerCase()) }))
    .sort((a, b) => a.far - b.far)
    .slice(0, most)
    .map(({ other }) => other);
}

// Where a quote stands in the words. It begins and ends where words do.
export function placesOfQuote(quote: string, words: string): number[] {
  const inWord = (one: string | undefined, other: string | undefined): boolean => /[\p{L}\d]{2}/u.test(`${one ?? ' '}${other ?? ' '}`);
  const found: number[] = [];
  for (let at = quote === '' ? -1 : words.indexOf(quote); at !== -1; at = words.indexOf(quote, at + 1)) {
    if (!inWord(words[at - 1], quote[0]) && !inWord(quote.at(-1), words[at + quote.length])) found.push(at);
  }
  return found;
}
