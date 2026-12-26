import {
  countLabel, formatInr, formatMinutes, formatInrShort, formatMoney, formatPercent, initials, localIsoDate, longDate, monthRanges, parseIsoDate, shortDate, shortDateTime,
} from './format'

describe('formatInr', () => {
  it('formats rupees with Indian grouping and no decimals', () => {
    expect(formatInr(24000)).toBe('₹24,000')
    expect(formatInr(142000)).toBe('₹1,42,000')
  })
})

describe('formatPercent', () => {
  it('shows one decimal', () => {
    expect(formatPercent(86.43)).toBe('86.4%')
  })
  it('shows a dash when there is no value', () => {
    expect(formatPercent(null)).toBe('—')
  })
})

describe('localIsoDate', () => {
  it('uses the local calendar day, not UTC', () => {
    expect(localIsoDate(new Date(2026, 11, 1, 23, 30))).toBe('2026-12-01')
    expect(localIsoDate(new Date(2026, 11, 1, 0, 15))).toBe('2026-12-01')
  })
})

describe('monthRanges', () => {
  it('returns whole calendar months, oldest first, current month last', () => {
    const ranges = monthRanges(new Date(2026, 11, 16), 6)
    expect(ranges).toHaveLength(6)
    expect(ranges[0]).toEqual({ label: 'Jul', from: '2026-07-01', to: '2026-07-31', current: false })
    expect(ranges[5]).toEqual({ label: 'Dec', from: '2026-12-01', to: '2026-12-31', current: true })
  })
  it('labels months with three letters', () => {
    expect(monthRanges(new Date(2026, 11, 16), 6).map(r => r.label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
  })
  it('ends February on the leap day', () => {
    const feb = monthRanges(new Date(2028, 2, 1), 2)[0]
    expect(feb.to).toBe('2028-02-29')
  })
  it('rolls back over the year boundary', () => {
    expect(monthRanges(new Date(2027, 0, 10), 2)[0].from).toBe('2026-12-01')
  })
})

describe('longDate', () => {
  it('writes the weekday, day, month and year', () => {
    expect(longDate(new Date(2026, 11, 16))).toBe('Wednesday, 16 December 2026')
  })
})

describe('initials', () => {
  it('takes the first letter of each name', () => {
    expect(initials('Priya', 'Sharma')).toBe('PS')
    expect(initials('priya', '')).toBe('P')
  })
})

describe('dates from the backend', () => {
  it('reads a date as that local calendar day in any time zone', () => {
    const d = parseIsoDate('2027-01-31')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2027, 0, 31, 0])
  })
  it('writes short dates with three-letter months', () => {
    expect(shortDate('2027-01-31')).toBe('31 Jan 2027')
    expect(shortDate('2026-09-01')).toBe('1 Sep 2026')
  })
  it('writes a date and time', () => {
    expect(shortDateTime('2026-12-26T10:53:12.802565')).toBe('26 Dec, 10:53')
  })
})

describe('countLabel', () => {
  it('uses the singular only for one', () => {
    expect(countLabel(1, 'batch', 'batches')).toBe('1 batch')
    expect(countLabel(0, 'batch', 'batches')).toBe('0 batches')
  })
})

describe('formatInrShort', () => {
  it.each([
    [0, '₹0'], [500, '₹500'], [33000, '₹33K'], [10500, '₹10.5K'], [1250000, '₹12.5L'], [310000, '₹3.1L'], [12000000, '₹1.2Cr'],
  ])('%d is %s', (amount, text) => {
    expect(formatInrShort(amount)).toBe(text)
  })
})

it('formatMoney keeps paise and leaves out empty ones', () => {
  expect(formatMoney(35000)).toBe('₹35,000')
  expect(formatMoney(1000.5)).toBe('₹1,000.50')
  expect(formatMoney(123456.05)).toBe('₹1,23,456.05')
})

it.each([[0, '0 min'], [45, '45 min'], [120, '2 h'], [200, '3 h 20 min']])('writes %i minutes as %s', (minutes, text) => {
  expect(formatMinutes(minutes)).toBe(text)
})
