export function parseUser(text: string): { id: string } {
  return JSON.parse(text) as { id: string };
}

const pending = (): Promise<void> => Promise.resolve();
pending(); // @expect @typescript-eslint/no-floating-promises
