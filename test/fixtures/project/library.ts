export const parsed = ["1", "2"].map(parseInt); // @expect typerail/no-callback-reference-extra-arguments
export const numbers = ["1", "2"].map(Number);

export function load(task: Promise<string>): Promise<string> {
  return task.catch((error: Error) => error.message); // @expect @typescript-eslint/use-unknown-in-catch-callback-variable
}

export const handled = (task: Promise<string>): Promise<string> => task.catch((error: unknown) => String(error));

export const sorted = [10, 9, 1].sort(); // @expect @typescript-eslint/require-array-sort-compare
export const words = ["b", "a"].sort();

class Money {
  constructor(readonly cents: number) {}
}

export const label = `Total: ${String(new Money(1))}`; // @expect @typescript-eslint/no-base-to-string

export const key = (search: string | undefined): string => JSON.stringify(search); // @expect typerail/no-undefined-json-stringify

export const slots = new Array<string>(3); // @expect typerail/no-sparse-array
export const zeros = new Array<number>(3).fill(0);

export const best = (scores: number[]): number => scores.reduce((a, b) => Math.max(a, b)); // @expect typerail/no-reduce-without-initial-value
export const total = (scores: number[]): number => scores.reduce((a, b) => a + b, 0);
