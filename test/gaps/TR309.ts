interface Options {
  verbose: boolean;
}

export function proof(): string {
  const input = { verbose: true, timeout: "fast" };
  const options: Options = input;
  const config = { timeout: 1000, ...options };
  return config.timeout.toFixed(0);
}
