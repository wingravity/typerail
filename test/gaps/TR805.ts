function highest(scores: number[]): number {
  return scores.reduce((best, score) => Math.max(best, score));
}

export function proof(): number {
  return highest([]);
}
