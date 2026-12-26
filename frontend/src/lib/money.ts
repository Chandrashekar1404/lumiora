/** What the backend stores: up to 10 digits and 2 decimals, never negative. */
export function amountProblem(amount: string): string | undefined {
  return /^\d{1,10}(\.\d{1,2})?$/.test(amount) ? undefined : 'Enter an amount such as 35000'
}
