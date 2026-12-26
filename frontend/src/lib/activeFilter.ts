/** The Active/Inactive filter as the URL holds it, shared by every list that has one. */
export const activeOptions = [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]

/** A value typed into the URL that is not one of the choices counts as no filter: the backend would refuse it. */
export function knownValue(value: string, options: { value: string }[]): string {
  return options.some(o => o.value === value) ? value : ''
}

/** A record id from the URL, or '' if it is not one. */
export function knownId(value: string): string {
  return /^\d{1,15}$/.test(value) ? value : ''
}
