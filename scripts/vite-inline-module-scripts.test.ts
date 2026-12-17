// @vitest-environment node
import {
  inlineModuleScriptsAsFiles,
  moveInlineModuleScripts,
} from './vite-inline-module-scripts.ts'

const PREAMBLE = `import { injectIntoGlobalHook } from "/@react-refresh";
injectIntoGlobalHook(window);`

test('moves an inline module script into a served file', () => {
  const files = new Map<string, string>()
  const html = moveInlineModuleScripts(
    `<head><script type="module">${PREAMBLE}</script></head>`,
    files,
  )
  expect(html).toBe(
    '<head><script type="module" src="/@dev-inline/0.js"></script></head>',
  )
  expect(files.get('/@dev-inline/0.js')).toBe(PREAMBLE)
})

test('leaves plain inline scripts (the hashed theme script) and src scripts alone', () => {
  const files = new Map<string, string>()
  const html = `<script>var t = 1</script>
<script type="module" src="/@vite/client"></script>
<script type="module" src="/src/main.tsx"></script>`
  expect(moveInlineModuleScripts(html, files)).toBe(html)
  expect(files.size).toBe(0)
})

test('numbers several inline module scripts in order', () => {
  const files = new Map<string, string>()
  moveInlineModuleScripts(
    '<script type="module">a()</script><script type="module">b()</script>',
    files,
  )
  expect([...files]).toEqual([
    ['/@dev-inline/0.js', 'a()'],
    ['/@dev-inline/1.js', 'b()'],
  ])
})

test('runs only on the dev server, never in production builds', () => {
  expect(inlineModuleScriptsAsFiles().apply).toBe('serve')
})
