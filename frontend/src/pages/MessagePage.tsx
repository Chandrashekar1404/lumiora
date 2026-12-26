import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type MessagePageProps = {
  title: string
  description: string
  action: ReactNode
  /** Inside the app shell: no full-screen height, no second <main>. */
  inline?: boolean
}

/** Centred title + text + action, for not-found and no-access pages. */
export function MessagePage({ title, description, action, inline = false }: MessagePageProps) {
  const Wrapper = inline ? 'div' : 'main'
  return (
    <Wrapper className={cn('flex items-center justify-center px-4', inline ? 'py-24' : 'min-h-screen')}>
      <div className="max-w-md text-center">
        <h1 className="text-2xl text-ink">{title}</h1>
        <p className="mt-2 text-sm text-ink-muted">{description}</p>
        <div className="mt-6">{action}</div>
      </div>
    </Wrapper>
  )
}
