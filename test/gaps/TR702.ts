type Sum = (...values: number[]) => number;

const add: Sum = (a: number, b: number) => a + b;

export function proof(): { expected: number; actual: number } {
  return { expected: 1, actual: add(1) };
}
