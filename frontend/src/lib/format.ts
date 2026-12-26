const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function formatInr(amount: number): string {
  return inr.format(amount)
}

const paise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

/** What one person owes or paid, to the paisa. `formatInr` rounds, so it is for totals only. */
export function formatMoney(amount: number): string {
  return Number.isInteger(amount) ? inr.format(amount) : paise.format(amount)
}

/** For tight spots such as chart labels: '₹33K', '₹12.5L' (lakh), '₹1.2Cr' (crore). */
export function formatInrShort(amount: number): string {
  const short = (n: number) => String(Math.round(n * 10) / 10)
  if (amount >= 1e7) return `₹${short(amount / 1e7)}Cr`
  if (amount >= 1e5) return `₹${short(amount / 1e5)}L`
  if (amount >= 1e3) return `₹${short(amount / 1e3)}K`
  return formatInr(amount)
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

/** Local midnight of a 'YYYY-MM-DD…' string. Never new Date(iso): that reads a bare date as UTC. */
export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, day)
}

function dayMonth(d: Date): string {
  return `${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })}` // en-GB writes "Sept"
}

/** '31 Jan 2027' */
export function shortDate(iso: string): string {
  const d = parseIsoDate(iso)
  return `${dayMonth(d)} ${d.getFullYear()}`
}

/** '26 Dec, 10:53' from a local date-time string without a zone, as the backend sends them. */
export function shortDateTime(iso: string): string {
  return `${dayMonth(parseIsoDate(iso))}, ${iso.slice(11, 16)}`
}

/** '3 h 20 min', '45 min', '2 h' */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function countLabel(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** The date, then the one thing on the dashboard that needs attention, if any. */
export function dashboardSubtitle(now: Date, extra?: string): string {
  return extra ? `${longDate(now)} · ${extra}` : longDate(now)
}

export function overdueAccountsText(n: number | undefined): string | undefined {
  return n ? `${countLabel(n, 'fee account', 'fee accounts')} overdue` : undefined
}
