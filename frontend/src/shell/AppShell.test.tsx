import { act, fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { roleHome } from '../auth/roles'
import { ok, stubApi } from '../test/api'
import { leadStats, overview } from '../test/fixtures'
import { renderAt, signedIn } from '../test/renderApp'

function stubShellData() {
  return stubApi({
    '/api/dashboard/me': ok({ role: 'ADMIN', unreadNotifications: 3, admin: { ...overview, leadsByStatus: { NEW: 12 } } }),
    '/api/dashboard/finance': ok({ summary: { overdueFeeAccounts: 37, overdueAmount: 0 } }),
  })
}

afterEach(() => vi.unstubAllGlobals())

const sidebar = () => screen.getByRole('navigation', { name: 'Main' })

it('shows the new-leads and overdue-fees counts in the admin menu', async () => {
  stubShellData()
  renderAt('/admin', signedIn('ADMIN'))
  expect(await within(sidebar()).findByRole('link', { name: /Leads.*12/ })).toBeInTheDocument()
  expect(await within(sidebar()).findByRole('link', { name: /Fees & payments.*37/ })).toBeInTheDocument()
})

it('shows the unread notification count on the bell', async () => {
  stubShellData()
  renderAt('/admin', signedIn('ADMIN'))
  expect(await screen.findByRole('link', { name: 'Notifications, 3 unread' })).toBeInTheDocument()
})

it('a menu entry opens its page and is marked current', async () => {
  stubShellData()
  renderAt('/admin', signedIn('ADMIN'))
  await userEvent.click(within(sidebar()).getByRole('link', { name: /^Reports/ }))
  expect(screen.getByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument()
  expect(within(sidebar()).getByRole('link', { name: /^Reports/ })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByTestId('where')).toHaveTextContent('/admin/reports')
})

it('the account block names the user and their role, and signs out from its menu', async () => {
  stubShellData()
  const auth = signedIn('ADMIN')
  renderAt('/admin', auth)
  const account = screen.getByRole('button', { name: /Ravi Kumar/ })
  expect(account).toHaveTextContent('RK')
  expect(account).toHaveTextContent('Admin · Demo Institute')
  await userEvent.click(account)
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
  expect(auth.logout).toHaveBeenCalled()
})

it('the account menu closes on Escape', async () => {
  stubShellData()
  renderAt('/admin', signedIn('ADMIN'))
  await userEvent.click(screen.getByRole('button', { name: /Ravi Kumar/ }))
  expect(screen.getByRole('menu')).toBeInTheDocument()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
})

it('on small screens the menu opens as a drawer that closes on navigation and on Escape', async () => {
  stubShellData()
  renderAt('/admin', signedIn('ADMIN'))
  await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  const drawer = screen.getByRole('dialog', { name: 'Menu' })
  await userEvent.click(within(drawer).getByRole('link', { name: 'Timetable' }))
  expect(screen.getByRole('heading', { level: 1, name: 'Timetable' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument()
})

it('a trainer gets the trainer menu', () => {
  stubShellData()
  renderAt('/trainer', signedIn('TRAINER'))
  expect(within(sidebar()).getByRole('link', { name: 'Assignments' })).toBeInTheDocument()
  expect(within(sidebar()).queryByRole('link', { name: /Leads/ })).not.toBeInTheDocument()
})

it('an unknown page inside a role home shows not-found inside the shell', () => {
  stubShellData()
  renderAt('/admin/does-not-exist', signedIn('ADMIN'))
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  expect(sidebar()).toBeInTheDocument()
})

it('a counselor sees their new leads beside Leads', async () => {
  stubApi({ '/api/dashboard/me': ok({ role: 'COUNSELOR', unreadNotifications: 0, counselor: { ...leadStats, byStatus: { NEW: 4 } } }) })
  renderAt('/counselor', signedIn('COUNSELOR'))
  expect(await within(sidebar()).findByRole('link', { name: /Leads.*4/ })).toBeInTheDocument()
})

it('an accountant sees overdue fee accounts beside Fees & payments', async () => {
  stubApi({ '/api/dashboard/me': ok({ role: 'ACCOUNTANT', unreadNotifications: 0, accountant: { overdueFeeAccounts: 2 } }) })
  renderAt('/accountant', signedIn('ACCOUNTANT'))
  expect(await within(sidebar()).findByRole('link', { name: /Fees & payments.*2/ })).toBeInTheDocument()
})

it("a trainer's shell never asks for finance figures", async () => {
  const calls = stubApi({ '/api/dashboard/me': ok({ role: 'TRAINER', unreadNotifications: 1 }) })
  renderAt('/trainer', signedIn('TRAINER'))
  await screen.findByRole('link', { name: 'Notifications, 1 unread' })
  expect(calls).not.toContain('/api/dashboard/finance')
})

it.each([['COUNSELOR', 1], ['TEAM_LEADER', 0]] as const)('counts active time for a %s: %i report', async (role, reports) => {
  vi.useFakeTimers()
  try {
    const calls = stubApi({})
    renderAt(roleHome(role), signedIn(role))
    fireEvent.keyDown(document.body)
    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(calls.filter(c => c === '/api/activity/ping')).toHaveLength(reports)
  } finally {
    vi.useRealTimers()
  }
})
