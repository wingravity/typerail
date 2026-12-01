interface Form {
  age: number;
  name: string;
}

function setField<K extends keyof Form>(form: Form, key: K, value: Form[K]): void {
  form[key] = value;
}

export function proof(): string {
  const form: Form = { age: 30, name: "Ada" };
  const key: keyof Form = form.name === "" ? "name" : "age";
  setField(form, key, "thirty");
  return form.age.toFixed(0);
}
