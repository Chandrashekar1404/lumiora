import { useQueryClient } from '@tanstack/react-query'

/**
 * Marks everything loaded so far as out of date after a change: one new user also changes
 * dashboard counts, organizations and the audit log. Only what is on screen loads again now.
 */
export function useInvalidateAll(): () => Promise<void> {
  const client = useQueryClient()
  return () => client.invalidateQueries()
}
