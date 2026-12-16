/** Test helpers: stub fetch with canned backend replies, matched by URL path + query prefix. */

export type Reply = { status: number; body: unknown }

export const ok = (data: unknown): Reply => ({ status: 200, body: { success: true, message: 'ok', timestamp: '', data } })

export const fail = (status = 500): Reply => ({
  status,
  body: { success: false, message: 'Something broke', timestamp: '' },
})

/**
 * Replies to each request with the route whose key is the longest prefix of
 * the request's path + query. Unmatched requests get a 404.
 * Returns the list of requested paths (with query), in order.
 */
export function stubApi(routes: Record<string, Reply>): string[] {
  const calls: string[] = []
  const keys = Object.keys(routes).sort((a, b) => b.length - a.length)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
      const path = url.pathname + url.search
      calls.push(path)
      const key = keys.find(k => path.startsWith(k))
      const reply = key ? routes[key] : fail(404)
      return new Response(JSON.stringify(reply.body), {
        status: reply.status,
        headers: { 'Content-Type': 'application/json' },
      })
    }),
  )
  return calls
}
