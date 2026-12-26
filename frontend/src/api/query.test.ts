import { pageOf } from '../test/fixtures'
import { listQuery, toOptions } from './query'

it('builds a list query without empty filters', () => {
  expect(listQuery({ search: 'java & c', active: '', page: 2 })).toBe('search=java+%26+c&page=2&size=20')
})

it('says so when a select holds only the first 100', () => {
  const page = pageOf([{ id: 1, name: 'Java' }], { totalElements: 101 })
  const option = (x: { id: number; name: string }) => ({ value: String(x.id), label: x.name })
  expect(toOptions(page, false, option)).toEqual({
    options: [{ value: '1', label: 'Java' }], hint: 'Showing the first 100. Ask for more if yours is missing.',
  })
  expect(toOptions(pageOf([]), false, option).hint).toBeUndefined()
  expect(toOptions(undefined, true, option)).toEqual({ options: [], hint: "Couldn't load the list. Close this and try again." })
})
