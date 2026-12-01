function round(value: number, digits = 0): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function proof(): { expected: number[]; actual: number[] } {
  return { expected: [1, 3, 4], actual: [1.25, 2.5, 3.75].map(round) };
}
