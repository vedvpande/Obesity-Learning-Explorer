/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { inlineModuleScriptsAsFiles } from './scripts/vite-inline-module-scripts.ts'

// https://vite.dev/config/
export default defineConfig({
  // inlineModuleScriptsAsFiles: dev only, so React starts under our CSP.
  plugins: [react(), tailwindcss(), inlineModuleScriptsAsFiles()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.ts',
  },
})
