// Shared helpers: a localhost-only static server, a Chrome launcher that uses
// the installed Chrome (puppeteer-core downloads nothing), and a network guard
// that blocks and records every request that is not to localhost.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import puppeteer from 'puppeteer-core'

export const AD_DIR = resolve(import.meta.dirname, '..')

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.vtt': 'text/vtt',
}

// Serve one directory on 127.0.0.1 with a random free port.
// With spa: true, unknown paths without a file extension get index.html
// (client-side routes such as /explore).
export async function startStaticServer(
  root = AD_DIR,
  { spa = false, index = 'ad.html' } = {},
) {
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
      let file = normalize(join(root, path === '/' ? index : path))
      if (!file.startsWith(root)) throw new Error('outside root')
      const isFile = await stat(file).then(
        (s) => s.isFile(),
        () => false,
      )
      if (!isFile && spa && !extname(path)) file = join(root, index)
      else if (!isFile) throw new Error('not a file')
      res.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      })
      res.end(await readFile(file))
    } catch {
      res.writeHead(404)
      res.end('not found')
    }
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const { port } = server.address()
  return {
    server,
    origin: `http://127.0.0.1:${port}`,
    close: () => new Promise((ok) => server.close(ok)),
  }
}

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean)
  const found = candidates.find((p) => existsSync(p))
  if (!found)
    throw new Error(
      'Chrome not found. Install Google Chrome or set CHROME_PATH.',
    )
  return found
}

export function requireTool(name) {
  try {
    execFileSync('which', [name], { stdio: 'pipe' })
  } catch {
    throw new Error(
      `${name} not found on PATH. On macOS: brew install ${name === 'ffprobe' ? 'ffmpeg' : name}`,
    )
  }
}

export async function launchChrome() {
  return puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-gpu',
      '--disable-gpu-compositing',
      '--font-render-hinting=none',
      '--disable-lcd-text',
      '--force-color-profile=srgb',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--no-default-browser-check',
    ],
  })
}

// Block everything except the allowed local origins; record what was blocked.
export async function guardNetwork(page, allowedOrigins, log) {
  await page.setRequestInterception(true)
  page.on('request', (req) => {
    const url = req.url()
    if (
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      allowedOrigins.some((o) => url.startsWith(o + '/') || url === o)
    ) {
      if (req.isInterceptResolutionHandled()) return
      return req.continue()
    }
    log.push(url)
    if (!req.isInterceptResolutionHandled()) req.abort('blockedbyclient')
  })
}
