import { defaultDueDate, discountProblem } from './feeTerms'

it('suggests the batch start as due date, or today once the batch is running', () => {
  const today = '2026-12-26'
  expect(defaultDueDate('2027-01-05', today)).toBe('2027-01-05')
  expect(defaultDueDate('2026-11-01', today)).toBe('2026-12-26')
})

it('accepts a discount up to the whole fee', () => {
  expect(discountProblem('', 35000)).toBeUndefined()
  expect(discountProblem('35000', 35000)).toBeUndefined()
  expect(discountProblem('35000.01', 35000)).toBe('The discount cannot be more than the course fee')
  expect(discountProblem('5,000', 35000)).toBe('Enter an amount such as 35000')
})
