import type { ProxyOptions } from 'vite'

// Development only. Vite (port 5173) has no /api of its own, so it passes
// /api on to netlify dev (port 8888, see [dev] in netlify.toml), which runs
// the functions. Then the site also works on http://localhost:5173 while
// `npm run dev` is running.

export const VITE_ORIGIN = 'http://localhost:5173'
export const NETLIFY_DEV_ORIGIN = 'http://localhost:8888'

// The CSRF check (netlify/lib/csrf.ts) only accepts POST/PATCH/DELETE whose
// Origin is the address the request was sent to. netlify dev sees proxied
// requests as sent to 8888, so a request from our own 5173 page is relabelled
// as 8888. Any other Origin (another website) is passed on unchanged, so it
// is still blocked.
export function originForNetlifyDev(origin: string | undefined) {
  return origin === VITE_ORIGIN ? NETLIFY_DEV_ORIGIN : origin
}

export function apiProxy(): Record<string, ProxyOptions> {
  return {
    '/api': {
      target: NETLIFY_DEV_ORIGIN,
      // Send Host: localhost:8888, so netlify dev sees the same request as
      // one made to it directly.
      changeOrigin: true,
      configure(proxy) {
        proxy.on('proxyReq', (proxyReq, req) => {
          const origin = originForNetlifyDev(req.headers.origin)
          if (origin) proxyReq.setHeader('origin', origin)
        })
      },
    },
  }
}
