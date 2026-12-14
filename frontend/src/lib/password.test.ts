import { isValidPassword, PASSWORD_RULE } from './password'

it.each([
  ['abcdefg1', true],
  ['abcdefgh', false],
  ['12345678', false],
  ['a1', false],
  ['a1'.repeat(50), true],
  ['a1'.repeat(51), false],
])('isValidPassword(%s) is %s', (pw, expected) => {
  expect(isValidPassword(pw)).toBe(expected)
})

it('describes the rule in plain words', () => {
  expect(PASSWORD_RULE).toBe('At least 8 characters, with a letter and a number.')
})
