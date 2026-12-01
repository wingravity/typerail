export function proof(): { expected: number[]; actual: number[] } {
  const scores = [10, 9, 100, 1];
  return { expected: [1, 9, 10, 100], actual: scores.sort() };
}
