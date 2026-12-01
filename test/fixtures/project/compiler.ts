const list: number[] = [1];
export const first: number = list[0]; // @expect TS2322

interface Options {
  name?: string;
}
export const options: Options = { name: undefined }; // @expect TS2375

export function implicitReturn(flag: boolean): number | undefined {
  if (flag) {
    return 1;
  }
}

export function fallthrough(n: 1 | 2): number {
  let total = 0;
  switch (n) {
    case 1: // @expect TS7029
      total += 1;
    case 2:
      total += 2;
  }
  return total;
}

export function caught(run: () => void): string {
  try {
    run();
    return "";
  } catch (e) {
    return e.message; // @expect TS18046 @typescript-eslint/no-unsafe-return
  }
}

import "./missing-polyfill.ts"; // @expect TS2882

declare const maybeName: string | undefined;
const unnamed = [1].map(() => ({ name: maybeName }));
export const named: Options[] = unnamed; // @expect TS2322

export function choose(select: (names: string[]) => Options): string | undefined {
  return select([]).name;
}
const findName = (names: string[]) => ({ name: names.find((name) => name === maybeName) });
export const chosen = choose(findName); // @expect TS2345

const counts: Record<string, number> = {};
export function countSecond(line: string): void {
  const columns = line.split(",");
  counts[columns[1].split(" ")[0]] = 1; // @expect TS2532 TS2538
}

export function firstWord(text: string): string {
  return text.split(" ")[0].trim(); // @expect TS2532
}

export function firstCharacter(text: string): string {
  return text.split("")[0].trim(); // @expect TS2532
}

export function domain(email: string): string {
  const [user] = email.split("@");
  return user.toLowerCase(); // @expect TS18048
}

export function totalLength(words: readonly string[]): number {
  let total = 0;
  for (let i = 0; i < words.length; i++) {
    total += words[i].length; // @expect TS2532
  }
  return total;
}

export function drainedLength(words: string[]): number {
  let total = 0;
  for (let i = 0; i < words.length; i++) {
    words.pop();
    total += words[i].length; // @expect TS2532
  }
  return total;
}
