interface Query {
  search?: string;
}

function cacheKey(query: Query): string {
  return JSON.stringify(query.search).toLowerCase();
}

export function proof(): string {
  return cacheKey({});
}
