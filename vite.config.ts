/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { apiProxy } from './scripts/vite-api-proxy.ts'
import { inlineModuleScriptsAsFiles } from './scripts/vite-inline-module-scripts.ts'

// https://vite.dev/config/
export default defineConfig({
  // inlineModuleScriptsAsFiles: dev only, so React starts under our CSP.
  plugins: [react(), tailwindcss(), inlineModuleScriptsAsFiles()],
  // Dev only: /api on port 5173 is passed on to netlify dev (8888), so the
  // site also works on http://localhost:5173 (see scripts/vite-api-proxy.ts).
  server: { proxy: apiProxy() },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.ts',
  },
})
