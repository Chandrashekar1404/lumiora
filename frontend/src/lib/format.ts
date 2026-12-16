const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function formatInr(amount: number): string {
  return inr.format(amount)
}

export function formatPercent(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(1)}%`
}

const pad = (n: number) => String(n).padStart(2, '0')

/** YYYY-MM-DD from the local calendar day. Never toISOString(): that shifts the day in IST. */
export function localIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export type MonthRange = { label: string; from: string; to: string; current: boolean }

/** The last `count` calendar months, oldest first, ending with the month of `today`. */
export function monthRanges(today: Date, count: number): MonthRange[] {
  return Array.from({ length: count }, (_, i) => {
    const offset = count - 1 - i
    const first = new Date(today.getFullYear(), today.getMonth() - offset, 1)
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
    return {
      label: first.toLocaleDateString('en-US', { month: 'short' }), // en-GB writes "Sept"
      from: localIsoDate(first),
      to: localIsoDate(last),
      current: offset === 0,
    }
  })
}

export function longDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function initials(first: string, last: string): string {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
}
