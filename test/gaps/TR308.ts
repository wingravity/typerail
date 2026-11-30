interface Named {
  name: string;
}

interface Person {
  name: string;
  age?: number;
}

export function proof(): string {
  const row = { name: "Ada", age: "unknown" };
  const named: Named = row;
  const person: Person = named;
  return person.age === undefined ? "" : person.age.toFixed(0);
}
