interface Settings {
  readonly domain?: string;
}

function shareLink(settings: Settings, id: string): string {
  return `${settings.domain}/share/${id}`;
}

export function proof(): { expected: string; actual: string } {
  return { expected: "/share/abc", actual: shareLink({}, "abc") };
}
