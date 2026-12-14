// Mirrors the backend PasswordPolicy so users see the rule before submitting.
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,100}$/

export const PASSWORD_RULE = 'At least 8 characters, with a letter and a number.'

export function isValidPassword(password: string): boolean {
  return PASSWORD_PATTERN.test(password)
}
