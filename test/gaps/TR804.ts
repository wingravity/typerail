export function proof(): string {
  let initials = "";
  for (const name of new Array<string>(2)) {
    initials += name.charAt(0);
  }
  return initials;
}
