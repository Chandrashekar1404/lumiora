import { changedFields } from './changedFields'

it('returns only the differing keys, with the new values', () => {
  expect(changedFields({ a: '1', b: '2', c: '' }, { a: '1', b: '', c: '3' })).toEqual({ b: '', c: '3' })
})
