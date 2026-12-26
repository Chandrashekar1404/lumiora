// The backend's rules and wording for contact fields, checked before sending.

export function emailProblem(email: string): string | undefined {
  return /^[^\s@]+@[^\s@]+$/.test(email) ? undefined : 'Invalid email address'
}

export function phoneProblem(phone: string): string | undefined {
  return /^\+?[0-9]{7,15}$/.test(phone) ? undefined : 'Phone must be 7-15 digits, optionally starting with +'
}
