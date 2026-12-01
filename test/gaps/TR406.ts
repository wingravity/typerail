class Field {
  #raw = "";

  get value(): string | number {
    return this.#raw;
  }

  set value(next: string | number) {
    this.#raw = String(next);
  }
}

export function proof(): string {
  const field = new Field();
  field.value = 5;
  return field.value.toFixed(1);
}
