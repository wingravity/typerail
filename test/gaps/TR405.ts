interface Cat {
  meow(): string;
}

interface Dog {
  bark(): string;
}

function speak(pet: Cat | Dog): string {
  return "meow" in pet ? pet.meow() : pet.bark();
}

export function proof(): string {
  const robot = { bark: () => "woof", meow: true };
  const dog: Dog = robot;
  return speak(dog);
}
