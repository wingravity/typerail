export function title(text: string): string {
  const data = JSON.parse(text); // @expect @typescript-eslint/no-unsafe-assignment
  const name: string = data.name; // @expect @typescript-eslint/no-unsafe-assignment @typescript-eslint/no-unsafe-member-access
  return `${name} ${String(data.title)} ${String(data.subtitle)}`; // @expect @typescript-eslint/no-unsafe-member-access @typescript-eslint/no-unsafe-member-access
}
