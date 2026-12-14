import { cn } from './cn'

it('merges and dedupes tailwind classes', () => {
  const hidden = false
  expect(cn('px-2 text-ink', hidden && 'hidden', 'px-4')).toBe('text-ink px-4')
})
