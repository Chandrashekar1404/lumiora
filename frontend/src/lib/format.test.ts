import { formatInr, formatPercent, initials, localIsoDate, longDate, monthRanges } from './format'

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
