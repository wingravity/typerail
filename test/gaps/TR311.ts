interface User {
  id: number;
  password: string;
}

function toPublic(user: User): Omit<User, "password"> {
  return user;
}

export function proof(): { expected: string; actual: string } {
  const user: User = { id: 1, password: "hunter2" };
  return { expected: '{"id":1}', actual: JSON.stringify(toPublic(user)) };
}
