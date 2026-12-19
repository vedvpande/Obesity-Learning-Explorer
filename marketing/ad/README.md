# Promo video pipeline

Builds the 30-second Obesity Learning Explorer promo in two cuts, 16:9
(1920×1080) and 9:16 (1080×1920). It also builds the posters and captions
for the "See it in action" section on the home page.

The same inputs always give the same frames: every frame comes from one
pure `render(t)` function in `ad.html`, any randomness uses a fixed seed,
and Chrome renders in software. Nothing calls a paid API, and nothing needs
secrets.

## What you need

- Node 24 or later
- Google Chrome (set `CHROME_PATH` if it is not in the usual place)
- FFmpeg, for encoding and loudness
- FluidSynth, only to re-make the music

On macOS: `brew install ffmpeg fluid-synth`.

```sh
cd marketing/ad
npm ci --ignore-scripts      # puppeteer-core only; uses your Chrome, downloads nothing
```

## Steps

Run each step from `marketing/ad` unless the step says otherwise.

| Step | Command | Makes |
|---|---|---|
| 1. Build the site | `VITE_APP_ENV=production npx vite build` (repo root) | `dist/` |
| 2. Capture real screens | `npm run capture` | `assets/screens/*.png`, `manifest.json` |
| 3. Music and sound effects | `npm run music` | `audio/music.wav`, `audio/sfx.wav` |
| 4. Check stills | `npm run stills` | `output/stills/` |
| 5. Silent preview | `npm run preview` | `output/preview-*.mp4` (half size, 30 fps) |
| 6. Final render | `npm run render` | `output/promo-16x9.mp4`, `output/promo-9x16.mp4` |
| 6b. Burn in captions | `npm run burn` | `output/promo-16x9-captioned.mp4`, `output/promo-9x16-captioned.mp4` |
| 7. Posters | `npm run posters` | `output/poster-16x9.jpg`, `output/poster-9x16.jpg` |
| 8. Captions | `npm run captions` | `output/captions.vtt` |
| 9. Put on the site | `npm run publish` | copies the captioned videos, posters and captions to `public/media/` |

Notes on the steps:

- **Capture (step 2)** serves `dist/` on 127.0.0.1 only. It answers
  `/api/*` from `data/obesity_countries.csv` using the app's own
  parser, and blocks and records every outside request. You do not need a
  database or Netlify.
- **Music (step 3)** needs the SoundFont. It is not in git. Download
  the pinned file from `config.music.soundfont.url` to
  `assets/soundfonts/GeneralUser-GS.sf2`. The script checks its sha256
  before it uses it.
- **Final render (step 6)** puts music and sound effects together, then
  sets loudness in two passes to −14 LUFS with a −1.5 dBTP ceiling. If
  `audio/` is missing, it renders a silent video. Add `--resume` after
  `npm run render --` to continue an interrupted render. `WORKERS=4` sets
  the number of Chrome processes. `SUB=2` averages sub-frames, for
  smoother motion blur.
- **Burn in captions (step 6b)** draws each cue from `config.captions`
  as a transparent image in Chrome (brand font, embedded, so no requests).
  FFmpeg then lays the images over the final video with short fades
  and re-encodes it at the same settings. All captions sit in one fixed
  band at the bottom (`config.burnedCaptions`), below all on-screen text.
  The site serves these captioned cuts, while the clean
  `output/promo-*.mp4` files stay as masters.
- **One scene:** `npm run scene -- <scene-id>` renders a single scene to
  `output/scene-*.mp4`.

## Where things live

- `config.mjs` holds the brand, timings, scenes, music, sound effects,
  loudness, poster time and caption text. Change things here first.
- `ad.html` is the scene engine. It draws one frame for a given time.
- `render.mjs` renders frames, encodes them, and handles posters, captions
  and publishing.
- `capture.mjs` captures the real screens.
- `music.mjs` writes the score note by note, renders it with FluidSynth,
  and makes the sound effects in code.
- `lib/local.mjs` has the local static server, the Chrome launcher and
  the network guard.

## What is in git

Tracked:

- the code
- the fonts and their licences
- the captured screens
- the final deliverables: `output/promo-*.mp4`, `output/poster-*.jpg`
  and `output/captions.vtt`

Ignored: `frames/`, previews, single-scene renders, `audio/`,
`assets/soundfonts/` and `node_modules/`.

MP4 files are stored with [Git LFS](https://git-lfs.com) (see the root
`.gitattributes`). Install git-lfs and run `git lfs install` before you
clone or commit a new render. The copies in `public/media/` are the
same files as the ones in `output/`, so LFS stores each video only once.
Videos committed before the switch to LFS stay in the old git history.

## Rules this pipeline keeps

- It only shows real screens of the real site, with real data. It adds no
  features, statistics, reviews or prices that the site does not have.
- It uses localhost only. Outside requests are blocked during capture and
  render, and listed in `output/network-*.json`.
- There is no narration and no AI voice. The captions describe the
  sounds.

Credits for the fonts and the SoundFont are in [LICENSES.md](LICENSES.md).
The site shows the same credits at `/licenses`.
