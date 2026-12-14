import { Navigate, Route, Routes } from 'react-router'
import type { Role } from './api/types'
import { useAuth } from './auth/authContext'
import { RedirectIfSignedIn, RequireAuth, RequireRole } from './auth/guards'
import { roleHome, roleLabel, ROLES } from './auth/roles'
import { Gallery } from './pages/Gallery'
import { NotFoundPage } from './pages/NotFoundPage'
import { RoleHomePage } from './pages/RoleHomePage'
import { LoginPage } from './pages/auth/LoginPage'

function HomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={user ? roleHome(user.role) : '/login'} replace />
}

const dashboardTitle = (role: Role) => `${roleLabel(role)} dashboard`

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<RedirectIfSignedIn />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/" element={<HomeRedirect />} />
        {ROLES.map(role => (
          <Route key={role} element={<RequireRole roles={[role]} />}>
            <Route path={`${roleHome(role)}/*`} element={<RoleHomePage title={dashboardTitle(role)} />} />
          </Route>
        ))}
      </Route>

      {import.meta.env.DEV && <Route path="/dev/components" element={<Gallery />} />}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
