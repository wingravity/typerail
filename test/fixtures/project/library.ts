export const parsed = ["1", "2"].map(parseInt); // @expect typerail/no-callback-reference-extra-arguments
export const numbers = ["1", "2"].map(Number);

export function load(task: Promise<string>): Promise<string> {
  return task.catch((error: Error) => error.message); // @expect typerail/no-typed-rejection-reason
}

export const handled = (task: Promise<string>): Promise<string> => task.catch((error: unknown) => String(error));

export const sorted = [10, 9, 1].sort(); // @expect @typescript-eslint/require-array-sort-compare
export const words = ["b", "a"].sort();

class Money {
  constructor(readonly cents: number) {}
}

export const label = `Total: ${String(new Money(1))}`; // @expect @typescript-eslint/no-base-to-string

export const key = (search: string | undefined): number => JSON.stringify(search).length; // @expect typerail/no-undefined-json-stringify
export const logged = (search: string | undefined): string => `search=${JSON.stringify(search)}`;

export const slots = [...new Array<string>(3)]; // @expect typerail/no-sparse-array
export const filledLater = new Array<string>(3);
export const zeros = new Array<number>(3).fill(0);

export const best = (scores: number[]): number => scores.reduce((a, b) => Math.max(a, b));
export const total = (scores: number[]): number => scores.reduce((a, b) => a + b, 0);

export const shareLink = (domain: string | undefined, id: string): string => `${domain}/share/${id}`; // @expect typerail/no-nullish-to-string
export const relativeLink = (domain: string | undefined, id: string): string => `${domain ?? ""}/share/${id}`;
