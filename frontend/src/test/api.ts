/** Test helpers: stub fetch with canned backend replies, matched by URL path + query prefix. */

export type Reply = { status: number; body: unknown }

export const ok = (data: unknown): Reply => ({ status: 200, body: { success: true, message: 'ok', timestamp: '', data } })

export const fail = (status = 500): Reply => ({
  status,
  body: { success: false, message: 'Something broke', timestamp: '' },
})

/** A 4xx reply as the backend's exception handler writes it. */
export const refuse = (status: number, message: string, errors?: Record<string, string>): Reply => ({
  status,
  body: { success: false, message, errors, timestamp: '' },
})

/** A fixed reply, or a function for one that changes between requests or arrives late. */
export type Route = Reply | ((path: string) => Reply | Promise<Reply>)

/**
 * Replies to each request with the route whose key is the longest prefix of
 * the request's path + query. A key may start with a method ('POST /api/users'),
 * which beats keys without one. Unmatched requests get a 404.
 * Returns the list of requested paths (with query), in order.
 */
export function stubApi(routes: Record<string, Route>): string[] {
  const calls: string[] = []
  const keys = Object.keys(routes).sort((a, b) => b.length - a.length)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = pathOf(input)
      calls.push(path)
      const withMethod = `${init?.method ?? 'GET'} ${path}`
      const key = keys.find(k => k.includes(' ') && withMethod.startsWith(k)) ?? keys.find(k => path.startsWith(k))
      const route = key ? routes[key] : fail(404)
      const reply = typeof route === 'function' ? await route(path) : route
      return new Response(JSON.stringify(reply.body), {
        status: reply.status,
        headers: { 'Content-Type': 'application/json' },
      })
    }),
  )
  return calls
}

function pathOf(input: RequestInfo | URL): string {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
  return url.pathname + url.search
}

/** The JSON bodies sent so far with `method` to exactly `path`; undefined for a request without one. */
export function sentBodies(method: string, path: string): unknown[] {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && pathOf(input) === path)
    .map(([, init]) => (typeof init?.body === 'string' ? JSON.parse(init.body) : undefined))
}
