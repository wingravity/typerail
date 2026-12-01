import { styleText } from "node:util";

type Format = Parameters<typeof styleText>[0];

export type Role = "strong" | "location" | "rule" | "detail" | "fix" | "docs";

export interface Style {
  readonly badge: (priority: number) => string;
  readonly paint: (role: Role, text: string) => string;
}

const ROLES: Readonly<Record<Role, Format>> = {
  strong: "bold",
  location: "blue",
  rule: "magenta",
  detail: "gray",
  fix: "green",
  docs: "blue",
};

const BADGES: readonly Format[] = [
  ["bgRed", "black", "bold"],
  ["bgMagenta", "black", "bold"],
  ["bgYellow", "black", "bold"],
  ["bgBlueBright", "black", "bold"],
  ["bgGray", "black", "bold"],
];

export const plainStyle: Style = {
  badge: (priority) => `[P${String(priority)}]`,
  paint: (_role, text) => text,
};

export const colorStyle: Style = {
  badge: (priority) => styleText(BADGES[priority] ?? "inverse", ` P${String(priority)} `, { validateStream: false }),
  paint: (role, text) => styleText(ROLES[role], text, { validateStream: false }),
};

export function styleFor(stream: NodeJS.WritableStream): Style {
  // styleText leaves the text unchanged when Node decides the stream gets no colors: not a terminal, NO_COLOR, FORCE_COLOR=0 or TERM=dumb.
  return styleText("bold", "x", { stream }) === "x" ? plainStyle : colorStyle;
}
