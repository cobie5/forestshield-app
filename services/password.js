export const passwordRules = [
  { label: "At least 8 characters", test: (value) => [...value].length >= 8 },
  { label: "An uppercase letter", test: (value) => /[A-Z]/.test(value) },
  { label: "A lowercase letter", test: (value) => /[a-z]/.test(value) },
  { label: "A number", test: (value) => /[0-9]/.test(value) },
  {
    label: "A symbol, such as ! or #",
    test: (value) => /[!@#$%^&*()_+=[\]{}|;:',.<>?/~`"\\-]/.test(value),
  },
];

export const validPassword = (value) =>
  passwordRules.every(({ test }) => test(value));
