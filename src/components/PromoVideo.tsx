import { useEffect, useRef, useState } from 'react'
import {
  CAPTIONS,
  FORMATS,
  MEDIA,
  ON_SCREEN_TEXT,
  type PromoFormat,
} from '../lib/promoVideo.ts'
import Icon from './ui/Icon.tsx'

// The 30-second promo in both cuts, widescreen and vertical (built by
// marketing/ad/, copied to public/media by `node render.mjs publish`).
// Until the visitor presses play, each player is only a poster image and a
// button: no <video> element, so the browser makes no media request at all.
// No autoplay; captions are on by default; one video plays at a time.

function Player({ format }: { format: PromoFormat }) {
  const media = MEDIA[format]
  const [started, setStarted] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  // Once the visitor has pressed play: start playback and move focus to the
  // player, so its own keyboard controls (space, arrows, fullscreen) work.
  useEffect(() => {
    const video = videoRef.current
    if (!started || !video) return
    video.focus()
    const playing = video.play()
    // Some browsers still refuse; the native controls remain available.
    if (playing && typeof playing.catch === 'function') {
      playing.catch(() => {})
    }
  }, [started])

  function showCaptions(video: HTMLVideoElement) {
    const track = video.textTracks[0]
    if (track) track.mode = 'showing'
  }

  // Starting one video pauses the other.
  function pauseOthers(video: HTMLVideoElement) {
    video
      .closest('[data-promo-videos]')
      ?.querySelectorAll('video')
      .forEach((other) => {
        if (other !== video && !other.paused) other.pause()
      })
  }

  const name = `${media.title} video tour`
  const portrait = format === 'portrait'

  return (
    <figure
      className={portrait ? 'mx-auto w-full max-w-xs lg:max-w-none' : 'w-full'}
    >
      <div
        className={`relative w-full overflow-hidden rounded-lg border border-line bg-navy shadow-sm ${
          portrait ? 'aspect-[9/16]' : 'aspect-video'
        }`}
      >
        {started ? (
          <video
            ref={videoRef}
            className="size-full"
            src={media.video}
            poster={media.poster}
            controls
            playsInline
            preload="none"
            tabIndex={0}
            aria-label={`Obesity Learning Explorer: ${name}, 30 seconds`}
            onLoadedMetadata={(e) => showCaptions(e.currentTarget)}
            onPlay={(e) => pauseOthers(e.currentTarget)}
          >
            <track
              kind="captions"
              src={CAPTIONS}
              srcLang="en"
              label="English (sound descriptions)"
              default
            />
          </video>
        ) : (
          <button
            type="button"
            onClick={() => setStarted(true)}
            aria-label={`Play the ${name} (30 seconds, no narration, captions on)`}
            className="group absolute inset-0 size-full cursor-pointer"
          >
            <img
              src={media.poster}
              alt=""
              width={media.width}
              height={media.height}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
            {/* A large, centred play button, so the poster reads as a video. */}
            <span className="absolute inset-0 flex items-center justify-center bg-navy/10 motion-safe:transition-colors group-hover:bg-navy/20">
              <span className="flex flex-col items-center gap-2">
                <span className="flex size-16 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg ring-4 ring-white/70 group-hover:bg-accent-hover motion-safe:transition-transform motion-safe:group-hover:scale-105 sm:size-20">
                  <Icon name="play" size={24} className="size-8 sm:size-9" />
                </span>
                <span className="rounded-full bg-navy/85 px-3 py-1 text-sm font-semibold text-white">
                  Play · 0:30
                </span>
              </span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-3 text-sm text-ink-2">
        <span className="font-semibold text-ink">{media.title}.</span>{' '}
        {media.hint}
      </figcaption>
    </figure>
  )
}

function PromoVideo() {
  return (
    <div>
      {/* Columns sized so both videos are the same height on wide screens. */}
      <div
        data-promo-videos
        className="grid gap-10 lg:grid-cols-[minmax(0,3.16fr)_minmax(0,1fr)] lg:items-start lg:gap-8"
      >
        {FORMATS.map((format) => (
          <Player key={format} format={format} />
        ))}
      </div>

      <details className="mt-6 max-w-2xl text-sm text-ink-2">
        <summary className="cursor-pointer font-medium text-ink">
          Read the text shown in the video
        </summary>
        <ol className="mt-3 list-decimal space-y-1 pl-5">
          {ON_SCREEN_TEXT.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
        <p className="mt-3">
          There is no narration. The captions describe the original music and
          sound effects.
        </p>
      </details>
    </div>
  )
}

export default PromoVideo
