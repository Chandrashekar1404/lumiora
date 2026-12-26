import { screen } from '@testing-library/react'
import { ROLES, roleHome } from './auth/roles'
import { navFor } from './shell/nav'
import { stubApi } from './test/api'
import { renderAt, signedIn } from './test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const entries = ROLES.flatMap(role => navFor(role).flatMap(group => group.items).map(item => [role, item.path] as const))

it.each(entries)('%s: the menu entry %s has a page', (role, path) => {
  stubApi({})
  renderAt(path ? `${roleHome(role)}/${path}` : roleHome(role), signedIn(role))
  expect(screen.getByRole('heading', { level: 1 })).not.toHaveTextContent('Page not found')
})

it.each([
  ['TEAM_LEADER', '/team-leader'],
  ['TRAINER_QUALITY_MANAGER', '/tqm'],
] as const)('%s lands on %s and may not open the pages of another role', (role, home) => {
  stubApi({})
  const { unmount } = renderAt('/', signedIn(role))
  expect(screen.getByTestId('where')).toHaveTextContent(home)
  unmount()
  renderAt('/admin/users', signedIn(role))
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent("You don't have access to this page")
})
