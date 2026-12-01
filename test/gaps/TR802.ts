class Money {
  constructor(readonly cents: number) {}
}

export function proof(): { expected: string; actual: string } {
  const price = new Money(1250);
  return { expected: "Total: 1250 cents", actual: `Total: ${String(price)} cents` };
}
