import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ListRow, RowList } from './ListRow'

it('wraps long text instead of cutting it off', () => {
  render(<RowList><ListRow title="Lumiora Test Institute another test" detail="Java Full Stack · Test Batch" /></RowList>)
  expect(screen.getByText('Lumiora Test Institute another test')).not.toHaveClass('truncate')
  expect(screen.getByText('Java Full Stack · Test Batch')).not.toHaveClass('truncate')
})
