// Frame renderer and encoder.
//
//   node render.mjs stills  [--v 16x9|9x16|both] [--times 3.2,6.8,...]
//   node render.mjs scene   <scene-id> [--v ...] [--fps 60]
//   node render.mjs preview [--v ...]          (half resolution, 30 fps)
//   node render.mjs video   [--v ...] [--resume]
//   SUB=2 node render.mjs video ...            (temporal supersampling)
//
// Every frame is drawn by ad.html's deterministic render(t). Frame i of an
// F-fps render shows t = i / F (with SUB, the average of SUB sub-frames
// spread across the frame interval). External requests are blocked and
// recorded in output/network-<fmt>.json.
import {
  mkdir,
  readFile,
  rename,
  stat,
  writeFile,
  readdir,
  rm,
  copyFile,
} from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { CONFIG } from './config.mjs'
import {
  AD_DIR,
  startStaticServer,
  launchChrome,
  guardNetwork,
  requireTool,
} from './lib/local.mjs'

const argv = process.argv.slice(2)
const cmd = argv[0]
const opt = (name, dflt) => {
  const i = argv.indexOf('--' + name)
  return i >= 0 ? argv[i + 1] : dflt
}
const flag = (name) => argv.includes('--' + name)
const formats = (v) => (v === 'both' ? ['16x9', '9x16'] : [v])
const WORKERS = Math.max(1, Number(process.env.WORKERS ?? 4))
const SUB = Math.max(1, Number(process.env.SUB ?? 1))

const DEFAULT_STILLS = [3.3, 6.9, 10.8, 15.6, 20.9, 25.4, 29.5]

async function withPages(fmt, scale, count, fn) {
  const srv = await startStaticServer()
  // One Chrome per worker: a background tab in a shared browser gets no
  // animation frames and stalls, so every worker keeps its own foreground page.
  const browsers = []
  const blocked = []
  try {
    const { width, height } = CONFIG.video.formats[fmt]
    const pages = await Promise.all(
      Array.from({ length: count }, async () => {
        const browser = await launchChrome()
        browsers.push(browser)
        const [page] = await browser.pages()
        await guardNetwork(page, [srv.origin], blocked)
        page.on('pageerror', (e) => {
          console.error('page error:', e.message)
          process.exitCode = 1
        })
        await page.setViewport({ width, height, deviceScaleFactor: scale })
        await page.goto(`${srv.origin}/ad.html?render&v=${fmt}`, {
          waitUntil: 'networkidle0',
        })
        await page.evaluate(() => window.__ready)
        return page
      }),
    )
    return await fn(pages)
  } finally {
    await mkdir(join(AD_DIR, 'output'), { recursive: true })
    await writeFile(
      join(AD_DIR, 'output', `network-${fmt}.json`),
      JSON.stringify(
        { format: fmt, blockedExternalRequests: blocked },
        null,
        2,
      ),
    )
    if (blocked.length)
      console.warn(
        `! ${blocked.length} external request(s) were blocked; see output/network-${fmt}.json`,
      )
    await Promise.all(browsers.map((b) => b.close()))
    await srv.close()
  }
}

async function shoot(page, t, file) {
  await page.evaluate((t) => window.render(t), t)
  // Two rAFs: let layout and paint settle before capture.
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
  const tmp = file + '.tmp.png'
  await page.screenshot({ path: tmp, type: 'png', optimizeForSpeed: false })
  await rename(tmp, file)
}

async function stills(fmt, times) {
  const dir = join(AD_DIR, 'output', 'stills')
  await mkdir(dir, { recursive: true })
  await withPages(fmt, 1, 1, async ([page]) => {
    for (const t of times) {
      const file = join(dir, `${fmt}_t${t.toFixed(2)}.png`)
      await shoot(page, t, file)
      console.log('still', file)
    }
  })
}

// Render frames [first, last) at `fps` (× SUB sub-frames) into dir.
async function renderFrames(fmt, { fps, scale, first, last, dir, resume }) {
  await mkdir(dir, { recursive: true })
  if (!resume) for (const f of await readdir(dir)) await rm(join(dir, f))
  const jobs = []
  for (let i = first; i < last; i++)
    for (let j = 0; j < SUB; j++) {
      const n = (i - first) * SUB + j
      const t = (i + j / SUB) / fps
      const file = join(dir, `${String(n).padStart(6, '0')}.png`)
      jobs.push({ t, file })
    }
  let todo = jobs
  if (resume) {
    todo = []
    for (const j of jobs) {
      if (!existsSync(j.file) || (await stat(j.file)).size === 0) todo.push(j)
    }
    console.log(
      `resume: ${jobs.length - todo.length} of ${jobs.length} frames already rendered`,
    )
  }
  const started = Date.now()
  let done = 0
  await withPages(
    fmt,
    scale,
    Math.min(WORKERS, todo.length || 1),
    async (pages) => {
      let next = 0
      await Promise.all(
        pages.map(async (page) => {
          while (next < todo.length) {
            const job = todo[next++]
            await shoot(page, job.t, job.file)
            if (++done % 60 === 0 || done === todo.length) {
              const rate = done / ((Date.now() - started) / 1000)
              process.stdout.write(
                `\r${fmt}: ${done}/${todo.length} frames  ${rate.toFixed(1)} fps  ETA ${Math.round((todo.length - done) / rate)}s   `,
              )
            }
          }
        }),
      )
    },
  )
  process.stdout.write('\n')
  return jobs.length
}

function run(bin, args) {
  return new Promise((ok, fail) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'inherit', 'inherit'] })
    p.on('close', (code) =>
      code === 0 ? ok() : fail(new Error(`${bin} exited ${code}`)),
    )
  })
}

// Music + SFX -> audio/soundtrack.wav: balanced, then two-pass (linear)
// loudness normalisation to the delivery target. Cached by input mtimes.
async function buildSoundtrack() {
  const dir = join(AD_DIR, 'audio')
  const music = join(dir, 'music.wav'),
    sfx = join(dir, 'sfx.wav'),
    out = join(dir, 'soundtrack.wav')
  if (!existsSync(music) || !existsSync(sfx)) return null
  if (existsSync(out)) {
    const [o, m, x] = await Promise.all([out, music, sfx].map((f) => stat(f)))
    if (o.mtimeMs > m.mtimeMs && o.mtimeMs > x.mtimeMs) return out
  }
  const { integrated: I, truePeak: TP, lra: LRA } = CONFIG.audio.loudness
  const g = CONFIG.audio.gainDb
  const pre = `[0:a]volume=${g.music}dB[m];[1:a]volume=${g.sfx}dB[s];[m][s]amix=inputs=2:normalize=0,atrim=0:${CONFIG.video.duration}`
  const { stderr } = await new Promise((ok, fail) => {
    const p = spawn('ffmpeg', [
      '-hide_banner',
      '-nostats',
      '-i',
      music,
      '-i',
      sfx,
      '-filter_complex',
      `${pre},loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:print_format=json`,
      '-f',
      'null',
      '-',
    ])
    let err = ''
    p.stderr.on('data', (d) => (err += d))
    p.on('close', (c) => (c === 0 ? ok({ stderr: err }) : fail(new Error(err))))
  })
  const m = JSON.parse(
    stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1),
  )
  await run('ffmpeg', [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    music,
    '-i',
    sfx,
    '-filter_complex',
    `${pre},loudnorm=I=${I}:TP=${TP}:LRA=${LRA}:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset},aresample=48000`,
    '-ac',
    '2',
    '-c:a',
    'pcm_s24le',
    out,
  ])
  console.log(
    `soundtrack: input ${m.input_i} LUFS -> target ${I} LUFS (audio/soundtrack.wav)`,
  )
  return out
}

async function burnCaptions(fmt) {
  requireTool('ffmpeg')
  const { width, height } = CONFIG.video.formats[fmt]
  const style = CONFIG.burnedCaptions[fmt]
  const fade = CONFIG.burnedCaptions.fade
  const sans = CONFIG.brand.fonts.sans
  const src = join(AD_DIR, 'output', `promo-${fmt}.mp4`)
  if (!existsSync(src))
    throw new Error(`missing output/promo-${fmt}.mp4: render the video first`)
  const dir = join(AD_DIR, 'frames', 'captions', fmt)
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })

  // 1. One transparent PNG per cue, drawn in Chrome with the brand font
  //    (embedded as a data URL, so the page makes no requests at all).
  const font = (await readFile(join(AD_DIR, sans.file))).toString('base64')
  const browser = await launchChrome()
  const blocked = []
  try {
    const page = await browser.newPage()
    await guardNetwork(page, [], blocked)
    await page.setViewport({ width, height, deviceScaleFactor: 1 })
    for (const [i, cue] of CONFIG.captions.entries()) {
      await page.setContent(
        `<!doctype html><html><head><style>
          @font-face { font-family: 'Captions'; src: url('data:font/woff2;base64,${font}') format('woff2'); font-weight: 100 900; }
          html, body { margin: 0; width: ${width}px; height: ${height}px; background: transparent; }
          .cap { position: absolute; left: 0; right: 0; bottom: ${style.bottomPx}px; text-align: center; }
          .cap span { display: inline-block; max-width: ${Math.round(width * 0.86)}px;
            font: 600 ${style.fontPx}px/1.3 'Captions', sans-serif; color: #fff;
            background: rgba(8, 18, 30, 0.8); border-radius: ${Math.round(style.fontPx * 0.35)}px;
            padding: ${Math.round(style.fontPx * 0.22)}px ${Math.round(style.fontPx * 0.6)}px; }
        </style></head><body><div class="cap"><span></span></div></body></html>`,
        { waitUntil: 'load' },
      )
      await page.$eval('.cap span', (el, t) => (el.textContent = t), cue.text)
      await page.evaluate(() => document.fonts.ready)
      const ok = await page.evaluate(() =>
        document.fonts.check("600 20px 'Captions'"),
      )
      if (!ok) throw new Error('caption font did not load')
      await page.screenshot({
        path: join(dir, `cue-${String(i).padStart(2, '0')}.png`),
        omitBackground: true,
      })
    }
  } finally {
    await browser.close()
  }
  if (blocked.length) throw new Error(`blocked requests: ${blocked.join(', ')}`)

  // 2. Lay each PNG over its time range, with a short fade in and out.
  const e = CONFIG.video.encode
  const fps = CONFIG.video.fps
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-stats', '-i', src]
  const filters = []
  let last = '0:v'
  for (const [i, cue] of CONFIG.captions.entries()) {
    args.push(
      '-loop',
      '1',
      '-framerate',
      String(fps),
      '-t',
      String(CONFIG.video.duration),
      '-i',
      join(dir, `cue-${String(i).padStart(2, '0')}.png`),
    )
    const k = i + 1
    filters.push(
      `[${k}:v]format=rgba,fade=t=in:st=${cue.start}:d=${fade}:alpha=1,fade=t=out:st=${(cue.end - fade).toFixed(3)}:d=${fade}:alpha=1[c${k}]`,
      `[${last}][c${k}]overlay=0:0:enable='between(t,${cue.start},${cue.end})'[v${k}]`,
    )
    last = `v${k}`
  }
  filters.push(`[${last}]format=${e.pixFmt}[vout]`)
  const out = join(AD_DIR, 'output', `promo-${fmt}-captioned.mp4`)
  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[vout]',
    '-map',
    '0:a?',
    '-frames:v',
    String(fps * CONFIG.video.duration),
    '-c:v',
    e.codec,
    '-preset',
    e.preset,
    '-crf',
    String(e.crf),
    '-pix_fmt',
    e.pixFmt,
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-colorspace',
    'bt709',
    '-c:a',
    'copy',
    '-movflags',
    '+faststart',
    out,
  )
  await run('ffmpeg', args)
  console.log('wrote', out)
}

async function encode({ dir, fps, frames, out, withAudio }) {
  requireTool('ffmpeg')
  const e = CONFIG.video.encode
  const args = [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-stats',
    '-framerate',
    String(fps * SUB),
    '-i',
    join(dir, '%06d.png'),
  ]
  // Soundtrack: audio/mix.wav if a mix exists; otherwise music + SFX from
  // music.mjs (no voiceover), loudness-normalised here to the delivery target.
  const mix = join(AD_DIR, 'audio', 'mix.wav')
  let audio = false
  if (withAudio && existsSync(mix)) {
    args.push('-i', mix)
    audio = true
  } else if (withAudio) {
    const st = await buildSoundtrack()
    if (st) {
      args.push('-i', st)
      audio = true
    }
  }
  const vf = []
  if (SUB > 1) vf.push(`tmix=frames=${SUB}`, `framestep=${SUB}`)
  vf.push('format=' + e.pixFmt)
  args.push(
    '-vf',
    vf.join(','),
    '-r',
    String(fps),
    '-frames:v',
    String(frames),
    '-c:v',
    e.codec,
    '-preset',
    e.preset,
    '-crf',
    String(e.crf),
    '-pix_fmt',
    e.pixFmt,
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-colorspace',
    'bt709',
    '-movflags',
    '+faststart',
  )
  if (audio)
    args.push(
      '-c:a',
      e.audioCodec,
      '-b:a',
      e.audioBitrate,
      '-ar',
      '48000',
      '-ac',
      '2',
      '-t',
      String(frames / fps),
    )
  else if (withAudio)
    console.warn('! no audio found (run music.mjs): encoding silent video')
  args.push(out)
  await run('ffmpeg', args)
  console.log('wrote', out)
}

async function main() {
  const v = opt('v', '16x9')
  if (cmd === 'stills') {
    const times = opt('times')
      ? opt('times').split(',').map(Number)
      : DEFAULT_STILLS
    for (const fmt of formats(v)) await stills(fmt, times)
  } else if (cmd === 'scene') {
    const id = argv[1],
      s = CONFIG.scenes.find((x) => x.id === id)
    if (!s)
      throw new Error(
        `unknown scene "${id}". Scenes: ${CONFIG.scenes.map((x) => x.id).join(', ')}`,
      )
    const fps = Number(opt('fps', CONFIG.video.fps))
    for (const fmt of formats(v)) {
      const dir = join(AD_DIR, 'frames', `scene-${id}-${fmt}`)
      const first = Math.round(s.start * fps),
        last = Math.round(s.end * fps)
      await renderFrames(fmt, {
        fps,
        scale: 0.5,
        first,
        last,
        dir,
        resume: flag('resume'),
      })
      await encode({
        dir,
        fps,
        frames: last - first,
        out: join(AD_DIR, 'output', `scene-${id}-${fmt}.mp4`),
        withAudio: false,
      })
    }
  } else if (cmd === 'preview') {
    const fps = 30
    for (const fmt of formats(v)) {
      const dir = join(AD_DIR, 'frames', `preview-${fmt}`)
      const frames = Math.round(CONFIG.video.duration * fps)
      await renderFrames(fmt, {
        fps,
        scale: 0.5,
        first: 0,
        last: frames,
        dir,
        resume: flag('resume'),
      })
      await encode({
        dir,
        fps,
        frames,
        out: join(AD_DIR, 'output', `preview-${fmt}.mp4`),
        withAudio: true,
      })
    }
  } else if (cmd === 'video') {
    const fps = CONFIG.video.fps
    for (const fmt of formats(v)) {
      const dir = join(AD_DIR, 'frames', `full-${fmt}`)
      const frames = Math.round(CONFIG.video.duration * fps) // 1800
      await renderFrames(fmt, {
        fps,
        scale: 1,
        first: 0,
        last: frames,
        dir,
        resume: flag('resume'),
      })
      await encode({
        dir,
        fps,
        frames,
        out: join(AD_DIR, 'output', `promo-${fmt}.mp4`),
        withAudio: true,
      })
    }
  } else if (cmd === 'posters') {
    // poster-<fmt>.jpg: the hook still at config.poster.at, as JPEG.
    await mkdir(join(AD_DIR, 'output'), { recursive: true })
    for (const fmt of formats(opt('v', 'both'))) {
      await stills(fmt, [CONFIG.poster.at])
      const png = join(
        AD_DIR,
        'output',
        'stills',
        `${fmt}_t${CONFIG.poster.at.toFixed(2)}.png`,
      )
      const jpg = join(AD_DIR, 'output', `poster-${fmt}.jpg`)
      requireTool('ffmpeg')
      await run('ffmpeg', [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        png,
        '-q:v',
        String(CONFIG.poster.quality),
        jpg,
      ])
      console.log('wrote', jpg)
    }
  } else if (cmd === 'burn') {
    // promo-<fmt>-captioned.mp4: the final video with the captions drawn
    // into the picture, so they show in any player (downloads, GitHub raw).
    // Each cue is drawn by Chrome as a transparent full-frame PNG in the
    // brand font, then laid over the video with FFmpeg's overlay filter.
    for (const fmt of formats(opt('v', 'both'))) await burnCaptions(fmt)
  } else if (cmd === 'captions') {
    await mkdir(join(AD_DIR, 'output'), { recursive: true })
    const ts = (sec) => {
      const ms = Math.round(sec * 1000)
      const pad = (n, w = 2) => String(n).padStart(w, '0')
      return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`
    }
    const body = CONFIG.captions
      .map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`)
      .join('\n')
    const file = join(AD_DIR, 'output', 'captions.vtt')
    await writeFile(
      file,
      `WEBVTT\n\nNOTE No narration. Captions describe the music and sound effects.\n\n${body}`,
    )
    console.log('wrote', file)
  } else if (cmd === 'publish') {
    // Copy the approved deliverables to the website (public/media).
    const dest = join(AD_DIR, '..', '..', 'public', 'media')
    await mkdir(dest, { recursive: true })
    // The site gets the captioned cuts, under the plain names.
    for (const f of [
      'promo-16x9-captioned.mp4',
      'promo-9x16-captioned.mp4',
      'poster-16x9.jpg',
      'poster-9x16.jpg',
      'captions.vtt',
    ]) {
      const src = join(AD_DIR, 'output', f)
      if (!existsSync(src))
        throw new Error(
          `missing output/${f}: run the render, burn, posters and captions commands first`,
        )
      const name =
        f === 'captions.vtt'
          ? 'promo-captions.vtt'
          : f.replace('-captioned', '')
      await copyFile(src, join(dest, name))
      console.log('published', f)
    }
  } else {
    console.log(
      'usage: node render.mjs stills|scene <id>|preview|video|burn|posters|captions|publish [--v 16x9|9x16|both] [--resume]',
    )
    process.exitCode = 1
  }
}

// Exit explicitly: a lingering Chrome or server handle must not keep Node alive.
main().then(
  () => process.exit(process.exitCode ?? 0),
  (e) => {
    console.error(e)
    process.exit(1)
  },
)
