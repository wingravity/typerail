function load(): Promise<string> {
  return Promise.reject("timeout");
}

export async function proof(): Promise<string> {
  return load().catch((error: Error) => error.message.toUpperCase());
}
