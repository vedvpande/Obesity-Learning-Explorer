// @vitest-environment node
import {
  apiProxy,
  NETLIFY_DEV_ORIGIN,
  originForNetlifyDev,
  VITE_ORIGIN,
} from './vite-api-proxy.ts'

test('a request from our own 5173 page is relabelled as netlify dev (8888)', () => {
  expect(originForNetlifyDev(VITE_ORIGIN)).toBe(NETLIFY_DEV_ORIGIN)
})

test('any other origin is passed on unchanged, so CSRF still blocks it', () => {
  expect(originForNetlifyDev('https://evil.example')).toBe(
    'https://evil.example',
  )
  expect(originForNetlifyDev('http://localhost:5174')).toBe(
    'http://localhost:5174',
  )
  expect(originForNetlifyDev(undefined)).toBeUndefined()
})

test('only /api is proxied, to netlify dev', () => {
  const proxy = apiProxy()
  expect(Object.keys(proxy)).toEqual(['/api'])
  expect(proxy['/api']?.target).toBe(NETLIFY_DEV_ORIGIN)
  expect(proxy['/api']?.changeOrigin).toBe(true)
})
