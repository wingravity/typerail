function countWords(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const word of text.split(" ")) {
    counts[word] = (counts[word] ?? 0) + 1;
  }
  return counts;
}

export function proof(): { expected: number; actual: unknown } {
  const counts = countWords("the constructor of the class");
  return { expected: 1, actual: counts["constructor"] };
}
