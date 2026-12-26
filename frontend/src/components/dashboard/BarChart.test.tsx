import { render, screen } from '@testing-library/react'
import { BarChart } from './BarChart'

it('names every bar and highlights only the current one', () => {
  render(
    <BarChart
      label="Collections"
      bars={[
        { label: 'Nov', value: 0, display: '₹0', current: false },
        { label: 'Dec', value: 500, display: '₹500', current: true },
      ]}
    />,
  )
  const chart = screen.getByRole('img', { name: 'Collections: Nov ₹0, Dec ₹500' })
  const highlighted = chart.querySelectorAll('.bg-accent-bright')
  expect(highlighted).toHaveLength(1)
  expect(highlighted[0]).toHaveAttribute('data-month', 'Dec')
})

it('draws flat bars when every value is zero', () => {
  const { container } = render(
    <BarChart label="Collections" bars={[{ label: 'Dec', value: 0, display: '₹0', current: true }]} />,
  )
  expect(container.innerHTML).not.toContain('NaN')
  expect(container.querySelector('[data-month="Dec"]')).toHaveStyle({ height: '2px' })
})
