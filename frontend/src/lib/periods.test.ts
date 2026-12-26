import { periodRange } from './periods'

const today = new Date(2026, 11, 26, 23, 30)

it('gives the first and last day of each period', () => {
  expect(periodRange('this-month', today)).toEqual({ from: '2026-12-01', to: '2026-12-26' })
  expect(periodRange('last-month', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
  expect(periodRange('this-year', today)).toEqual({ from: '2026-01-01', to: '2026-12-26' })
  expect(periodRange('all', today)).toEqual({})
})

it('last month in January is December of the year before', () => {
  expect(periodRange('last-month', new Date(2027, 0, 31))).toEqual({ from: '2026-12-01', to: '2026-12-31' })
})

it('a custom period may be open at one end', () => {
  expect(periodRange('custom', today, { from: '2026-05-01', to: '' })).toEqual({ from: '2026-05-01' })
})
