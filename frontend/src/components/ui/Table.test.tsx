import { render, screen } from '@testing-library/react'
import { Table, type Column } from './Table'
import { EmptyState } from './EmptyState'

type Row = { id: number; name: string; receipt: string }
const cols: Column<Row>[] = [
  { key: 'name', header: 'Student name', render: r => r.name },
  { key: 'receipt', header: 'Receipt no.', render: r => r.receipt, mono: true },
]

it('renders headers in the given sentence case, not uppercase', () => {
  render(<Table columns={cols} rows={[]} getRowKey={r => r.id} />)
  const th = screen.getByRole('columnheader', { name: 'Student name' })
  expect(th.className).not.toMatch(/uppercase|tracking-/)
})

it('shows the empty state when there are no rows', () => {
  render(<Table columns={cols} rows={[]} getRowKey={r => r.id} empty={<EmptyState title="No payments yet" />} />)
  expect(screen.getByText('No payments yet')).toBeInTheDocument()
  expect(screen.queryAllByRole('row')).toHaveLength(1)
})

it('falls back to a default empty message', () => {
  render(<Table columns={cols} rows={[]} getRowKey={r => r.id} />)
  expect(screen.getByText('Nothing here yet')).toBeInTheDocument()
})

it('renders mono columns in JetBrains Mono', () => {
  render(<Table columns={cols} rows={[{ id: 1, name: 'Asha', receipt: 'RCP-000123' }]} getRowKey={r => r.id} />)
  expect(screen.getByText('RCP-000123')).toHaveClass('font-mono')
})

it('long cell text truncates with a title tooltip', () => {
  const long = 'Venkata Subrahmanya Lakshmi Narasimha Rao'
  render(<Table columns={cols} rows={[{ id: 1, name: long, receipt: 'R1' }]} getRowKey={r => r.id} />)
  const cell = screen.getByText(long)
  expect(cell).toHaveClass('truncate')
  expect(cell).toHaveAttribute('title', long)
})

it('shows skeleton rows while loading instead of the empty state', () => {
  render(<Table columns={cols} rows={[]} getRowKey={r => r.id} loading />)
  expect(screen.queryByText('Nothing here yet')).not.toBeInTheDocument()
  expect(screen.getAllByRole('row')).toHaveLength(4)
})

it('keeps a minimum width so phones scroll sideways instead of crushing columns', () => {
  render(<Table columns={cols} rows={[]} getRowKey={r => r.id} />)
  expect(screen.getByRole('table')).toHaveStyle({ minWidth: '640px' })
})

it('lets a narrow card lower the minimum width before it scrolls sideways', () => {
  render(<Table columns={[{ key: 'a', header: 'A', render: (r: { id: number }) => r.id }]} rows={[{ id: 1 }]} getRowKey={r => r.id} minWidth={520} />)
  expect(screen.getByRole('table')).toHaveStyle({ minWidth: '520px' })
})

it('gives a column its fixed width and leaves the others to share the rest', () => {
  render(<Table columns={[{ ...cols[0] }, { ...cols[1], width: 152 }]} rows={[]} getRowKey={r => r.id} />)
  expect(screen.getByRole('columnheader', { name: 'Receipt no.' })).toHaveStyle({ width: '152px' })
  expect(screen.getByRole('columnheader', { name: 'Student name' }).style.width).toBe('')
})
