import { marksProblem } from './marks'

it.each(['0', '72', '72.5', '100', '100.00'])('accepts %s of 100', marks => expect(marksProblem(marks, 100)).toBeUndefined())
it.each(['', '-1', '1.234', 'abc', '1e2', '1234567'])('refuses %j', marks => expect(marksProblem(marks)).toBe('Enter marks such as 72 or 72.5'))
it('refuses more than the maximum', () => expect(marksProblem('100.5', 100)).toBe('The maximum is 100'))
