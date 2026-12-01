interface Prices {
  apple: number;
  pear: number;
}

export function proof(): string[] {
  const row = { apple: 1, pear: 2, note: "sale" };
  const prices: Prices = row;
  return Object.values(prices).map((price) => price.toFixed(2));
}
