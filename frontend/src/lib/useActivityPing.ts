import { useEffect } from 'react'
import { api } from '../api/client'

const MINUTE = 60_000
// Things only a person does. Not 'scroll': pages also scroll by themselves.
const SIGNS_OF_USE = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const

/** Reports each minute in which the person really used the app. What they did is not sent. */
export function useActivityPing(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    let used = false
    const noteUse = () => {
      used = true
    }
    const report = () => {
      const visible = document.visibilityState === 'visible'
      // A lost minute is not worth interrupting anyone's work for.
      if (used && visible) api('/api/activity/ping', { method: 'POST' }).catch(() => {})
      used = false
    }
    SIGNS_OF_USE.forEach(sign => window.addEventListener(sign, noteUse, { passive: true }))
    const timer = setInterval(report, MINUTE)
    return () => {
      clearInterval(timer)
      SIGNS_OF_USE.forEach(sign => window.removeEventListener(sign, noteUse))
    }
  }, [enabled])
}
