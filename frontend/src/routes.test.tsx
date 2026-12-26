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
