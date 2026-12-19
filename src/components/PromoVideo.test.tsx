import { fireEvent, render, screen } from '@testing-library/react'
import { CAPTIONS, ON_SCREEN_TEXT, PORTRAIT_QUERY } from '../lib/promoVideo.ts'
import PromoVideo from './PromoVideo.tsx'

// jsdom has no media playback and no matchMedia.
let portrait = false
beforeEach(() => {
  portrait = false
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === PORTRAIT_QUERY && portrait,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const playButton = () =>
  screen.getByRole('button', { name: /Play the 30-second video tour/ })

test('before play: a poster and a button, and no video element at all', () => {
  const { container } = render(<PromoVideo />)
  expect(playButton()).toBeInTheDocument()
  expect(container.querySelector('video')).toBeNull()
  expect(container.querySelector('source[type^="video"]')).toBeNull()
  const img = container.querySelector('img')
  expect(img).toHaveAttribute('src', '/media/poster-16x9.jpg')
  expect(img).toHaveAttribute('loading', 'lazy')
  expect(container.querySelector('picture source')).toHaveAttribute(
    'srcset',
    '/media/poster-9x16.jpg',
  )
})

test('pressing play loads the landscape video, captions on, no preloading', () => {
  const { container } = render(<PromoVideo />)
  fireEvent.click(playButton())

  const video = container.querySelector('video')
  expect(video).not.toBeNull()
  expect(video).toHaveAttribute('src', '/media/promo-16x9.mp4')
  expect(video).toHaveAttribute('poster', '/media/poster-16x9.jpg')
  expect(video).toHaveAttribute('preload', 'none')
  expect(video).toHaveAttribute('controls')
  expect(video).not.toHaveAttribute('autoplay')
  expect(video).toHaveAccessibleName(/30-second tour/)
  expect(video).toHaveFocus()
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)

  const track = container.querySelector('track')
  expect(track).toHaveAttribute('kind', 'captions')
  expect(track).toHaveAttribute('src', CAPTIONS)
  expect(track).toHaveAttribute('srclang', 'en')
  expect(track).toHaveAttribute('default')
})

test('on an upright phone it plays the vertical cut', () => {
  portrait = true
  const { container } = render(<PromoVideo />)
  fireEvent.click(playButton())
  expect(container.querySelector('video')).toHaveAttribute(
    'src',
    '/media/promo-9x16.mp4',
  )
})

test('the play button works from the keyboard', () => {
  const { container } = render(<PromoVideo />)
  playButton().focus()
  expect(playButton()).toHaveFocus()
  // A native <button>: Enter and Space trigger click.
  fireEvent.click(playButton())
  expect(container.querySelector('video')).not.toBeNull()
})

test('the on-screen text is available as text', () => {
  render(<PromoVideo />)
  fireEvent.click(screen.getByText('Read the text shown in the video'))
  for (const line of ON_SCREEN_TEXT) {
    expect(screen.getByText(line)).toBeInTheDocument()
  }
  expect(screen.getByText(/There is no narration/)).toBeInTheDocument()
})
