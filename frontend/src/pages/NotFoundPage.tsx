import { Link } from 'react-router'
import { MessagePage } from './MessagePage'

export function NotFoundPage() {
  return (
    <MessagePage
      title="Page not found"
      description="The link may be old or mistyped."
      action={<Link to="/" className="text-sm font-medium text-accent hover:underline">Go to your dashboard</Link>}
    />
  )
}
