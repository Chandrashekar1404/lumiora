import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pager } from './Pager'

const show = (page: number, totalElements = 45) => {
  const onPage = vi.fn()
  render(<Pager page={page} size={20} totalElements={totalElements} totalPages={Math.ceil(totalElements / 20)} onPage={onPage} />)
  return onPage
}
const button = (name: string) => screen.getByRole('button', { name })

it('says which rows are shown and moves both ways', async () => {
  const onPage = show(1)
  expect(screen.getByText('21-40 of 45')).toBeInTheDocument()
  await userEvent.click(button('Previous'))
  await userEvent.click(button('Next'))
  expect(onPage.mock.calls).toEqual([[0], [2]])
})

it('stops at both ends', () => {
  show(0)
  expect(button('Previous')).toBeDisabled()
  expect(button('Next')).toBeEnabled()
})

it('ends on a short last page', () => {
  show(2)
  expect(screen.getByText('41-45 of 45')).toBeInTheDocument()
  expect(button('Next')).toBeDisabled()
})

it('shows nothing for an empty list', () => {
  show(0, 0)
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
})
