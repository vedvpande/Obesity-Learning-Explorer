import { useEffect, useRef, useState } from 'react'
import {
  CAPTIONS,
  MEDIA,
  ON_SCREEN_TEXT,
  pickFormat,
  PORTRAIT_QUERY,
} from '../lib/promoVideo.ts'
import Icon from './ui/Icon.tsx'

// The 30-second promo (built by marketing/ad/, copied to public/media by
// `node render.mjs publish`). Until the visitor presses play this renders
// only a poster image and a button: no <video> element, so the browser makes
// no media request at all. No autoplay; captions are on by default.

function PromoVideo() {
  const [format, setFormat] = useState<ReturnType<typeof pickFormat> | null>(
    null,
  )
  const videoRef = useRef<HTMLVideoElement>(null)

  // Once the visitor has pressed play: start playback and move focus to the
  // player, so its own keyboard controls (space, arrows, fullscreen) work.
  useEffect(() => {
    const video = videoRef.current
    if (!format || !video) return
    video.focus()
    const playing = video.play()
    // Some browsers still refuse; the native controls remain available.
    if (playing && typeof playing.catch === 'function') {
      playing.catch(() => {})
    }
  }, [format])

  function showCaptions(video: HTMLVideoElement) {
    const track = video.textTracks[0]
    if (track) track.mode = 'showing'
  }

  const frame =
    'relative mx-auto w-full overflow-hidden rounded-lg border border-line bg-navy shadow-sm aspect-video max-sm:portrait:aspect-[9/16] max-sm:portrait:max-w-sm'

  return (
    <div>
      <div className={frame}>
        {format ? (
          <video
            ref={videoRef}
            className="size-full"
            src={MEDIA[format].video}
            poster={MEDIA[format].poster}
            controls
            playsInline
            preload="none"
            tabIndex={0}
            aria-label="Obesity Learning Explorer: a 30-second tour of the site"
            onLoadedMetadata={(e) => showCaptions(e.currentTarget)}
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
            onClick={() => setFormat(pickFormat())}
            aria-label="Play the 30-second video tour (no narration, captions on)"
            className="group absolute inset-0 size-full cursor-pointer"
          >
            <picture>
              <source media={PORTRAIT_QUERY} srcSet={MEDIA.portrait.poster} />
              <img
                src={MEDIA.landscape.poster}
                alt=""
                width={1920}
                height={1080}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </picture>
            <span className="absolute inset-x-0 bottom-0 flex justify-center pb-6 sm:pb-8">
              <span className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 font-semibold text-accent-ink shadow-md motion-safe:transition-colors group-hover:bg-accent-hover">
                <Icon name="play" />
                Play video
                <span className="font-normal opacity-90">0:30</span>
              </span>
            </span>
          </button>
        )}
      </div>

      <details className="mx-auto mt-4 max-w-2xl text-sm text-ink-2">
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
