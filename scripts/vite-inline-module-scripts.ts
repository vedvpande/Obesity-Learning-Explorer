import type { Plugin } from 'vite'

// Development only (`npm run dev`). @vitejs/plugin-react adds an inline
// <script type="module"> to index.html that starts React's live reload.
// netlify dev sends our real Content-Security-Policy (netlify.toml), which
// blocks inline scripts it has no hash for, so React never started and the
// page stayed blank. This plugin serves each inline module script as a small
// file from our own server instead, which the CSP already allows ('self').
// Production builds never run it (apply: 'serve') and have no such script.

const PATH_PREFIX = '/@dev-inline/'
// Only scripts written exactly as <script type="module">…</script>, with no
// src: plain <script> (our hashed theme script) and src scripts are left alone.
const INLINE_MODULE = /<script type="module">([\s\S]*?)<\/script>/g

export function moveInlineModuleScripts(
  html: string,
  files: Map<string, string>,
): string {
  let count = 0
  return html.replace(INLINE_MODULE, (_match, code: string) => {
    const path = `${PATH_PREFIX}${count++}.js`
    files.set(path, code)
    return `<script type="module" src="${path}"></script>`
  })
}

export function inlineModuleScriptsAsFiles(): Plugin {
  const files = new Map<string, string>()
  return {
    name: 'inline-module-scripts-as-files',
    apply: 'serve',
    transformIndexHtml: {
      // After plugin-react has added its script.
      order: 'post',
      handler: (html) => moveInlineModuleScripts(html, files),
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const code = req.url ? files.get(req.url) : undefined
        if (code === undefined) return next()
        res.setHeader('content-type', 'text/javascript')
        res.setHeader('cache-control', 'no-store')
        res.end(code)
      })
    },
  }
}
