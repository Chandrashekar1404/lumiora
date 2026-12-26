// The backend's rules and wording for contact fields, checked before sending.

export function emailProblem(email: string): string | undefined {
  return /^[^\s@]+@[^\s@]+$/.test(email) ? undefined : 'Invalid email address'
}

/** Users may have up to 15 digits, leads 14. */
export function phoneProblem(phone: string, max: 14 | 15 = 15): string | undefined {
  return new RegExp(`^\\+?[0-9]{7,${max}}$`).test(phone) ? undefined : `Phone must be 7-${max} digits, optionally starting with +`
}
