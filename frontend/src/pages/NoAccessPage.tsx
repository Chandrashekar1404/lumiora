import { Link } from 'react-router'
import { useAuth } from '../auth/authContext'
import { roleHome } from '../auth/roles'
import { MessagePage } from './MessagePage'

export function NoAccessPage() {
  const { user } = useAuth()
  return (
    <MessagePage
      title="You don't have access to this page"
      description="Your role can't open this page. If you think you should, ask your administrator."
      action={
        <Link to={user ? roleHome(user.role) : '/'} className="text-sm font-medium text-accent hover:underline">
          Go to your dashboard
        </Link>
      }
    />
  )
}
