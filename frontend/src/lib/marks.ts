/** What the backend stores: up to 6 digits and 2 decimals, never negative, and not above `max`. */
export function marksProblem(marks: string, max?: number): string | undefined {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(marks)) return 'Enter marks such as 72 or 72.5'
  return max !== undefined && Number(marks) > max ? `The maximum is ${max}` : undefined
}

export function maxMarksProblem(marks: string): string | undefined {
  return marksProblem(marks) || Number(marks) === 0 ? 'Enter a number above 0' : undefined
}
