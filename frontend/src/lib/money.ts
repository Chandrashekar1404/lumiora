import { formatMoney } from './format'

/** What the backend stores: up to 10 digits and 2 decimals, never negative. */
export function amountProblem(amount: string): string | undefined {
  return /^\d{1,10}(\.\d{1,2})?$/.test(amount) ? undefined : 'Enter an amount such as 35000'
}

/** Like `amountProblem`, and zero is refused too. */
export function positiveAmountProblem(amount: string): string | undefined {
  return amountProblem(amount) ?? (Number(amount) === 0 ? 'Enter an amount above 0' : undefined)
}

export function paymentProblem(amount: string, balance: number): string | undefined {
  return positiveAmountProblem(amount) ?? (Number(amount) > balance ? `The balance is ${formatMoney(balance)}` : undefined)
}
