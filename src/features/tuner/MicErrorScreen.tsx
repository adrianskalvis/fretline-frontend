import type { MicErrorCode } from '../../lib/audio/listener'

interface ErrorCopy {
  title: string
  body: string
  steps?: readonly string[]
}

const COPY: Record<MicErrorCode, ErrorCopy> = {
  denied: {
    title: 'Microphone access is blocked',
    body: 'The tuner listens to your guitar through the microphone. This site is not allowed to use it yet.',
    steps: [
      'Tap the lock or settings icon next to the address bar.',
      'Open Site settings (Safari: Website Settings) and set Microphone to Allow.',
      'On iPhone you can also check Settings, Apps, Safari, Microphone.',
      'Come back here and press Try again.',
    ],
  },
  insecure: {
    title: 'This page is not secure',
    body: 'Browsers only open the microphone on secure pages. Open Fretline with an address that starts with https://, or use localhost on your own computer, then try again.',
  },
  unsupported: {
    title: 'This browser cannot record audio',
    body: 'Open Fretline in a current version of Safari, Chrome, Edge or Firefox. In-app browsers inside other apps often block the microphone.',
  },
  'no-device': {
    title: 'No microphone found',
    body: 'Connect a microphone or headset, or check that the built in microphone is enabled, then try again.',
  },
  busy: {
    title: 'The microphone is in use',
    body: 'Another app or browser tab is using the microphone. Close it (calls, voice recorders, other tuners), then try again.',
  },
  unknown: {
    title: 'The microphone could not start',
    body: 'Something stopped the microphone from opening. Try again. If it keeps failing, reload the page.',
  },
}

export function MicErrorScreen({ code, onRetry }: { code: MicErrorCode; onRetry(): void }) {
  const copy = COPY[code]
  return (
    <div className="tuner-error card" role="alert">
      <h2 className="tuner-error-title">{copy.title}</h2>
      <p className="muted">{copy.body}</p>
      {copy.steps && (
        <ol className="tuner-error-steps muted">
          {copy.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <button type="button" className="btn btn-primary btn-lg" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
