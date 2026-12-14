import { readFileSync } from 'node:fs'

const css = readFileSync('src/styles/index.css', 'utf8')

const expected: Record<string, string> = {
  canvas: '#F5F5F5',
  surface: '#FFFFFF',
  ink: '#252525',
  'ink-muted': '#666666',
  line: '#D1D1D1',
  accent: '#C8431F',
  'accent-bright': '#FB542B',
  success: '#1E9E6A',
  warning: '#B7790C',
  danger: '#D9443A',
}

it.each(Object.entries(expected))('defines --color-%s as %s', (name, hex) => {
  expect(css).toMatch(new RegExp(`--color-${name}:\\s*${hex};`, 'i'))
})

it('defines the soft ease-out curve', () => {
  expect(css).toContain('--ease-out-soft: cubic-bezier(0.22, 1, 0.36, 1)')
})

it('uses canvas as the body background', () => {
  expect(css).toMatch(/body\s*{[^}]*background-color:\s*var\(--color-canvas\)/)
})
