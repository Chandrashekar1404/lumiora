import { amountProblem } from './money'

/** The batch's first day, or today if that has passed, so a new fee is never overdue at once. Dates are 'YYYY-MM-DD'. */
export function defaultDueDate(batchStart: string, today: string): string {
  return batchStart > today ? batchStart : today
}

/** Without a known `fee` only the format is checked; the backend checks the rest. */
export function discountProblem(discount: string, fee: number | undefined): string | undefined {
  if (!discount) return undefined
  const problem = amountProblem(discount)
  if (problem) return problem
  return fee !== undefined && Number(discount) > fee ? 'The discount cannot be more than the course fee' : undefined
}
