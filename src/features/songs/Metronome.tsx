import { useRef } from 'react'
import { BEAT_CHOICES, MAX_BPM, MIN_BPM, clampBpm, recentTaps, tapBpm } from '../../lib/audio/tempo'
import type { MetronomeHandle } from './useMetronome'
import type { SongTempo } from './useSongTempo'

interface Props {
  bpm: number
  beatsPerBar: number
  /** The song's default tempo and where it came from. */
  tempo: SongTempo
  /** True when the user moved away from the default. */
  changed: boolean
  onReset: () => void
  metronome: MetronomeHandle
  onBpm: (bpm: number) => void
  onBeats: (beats: number) => void
  /** Tap tempo, shared with the T key so both feed one tap list. */
  onTap: () => void
}

/** Returns a tap handler. Each call adds a tap; from the second tap in a count it sets the tempo. */
export function useTap(onBpm: (bpm: number) => void): () => void {
  const taps = useRef<number[]>([])
  return () => {
    taps.current = recentTaps([...taps.current, performance.now() / 1000])
    const bpm = tapBpm(taps.current)
    if (bpm !== null) onBpm(bpm)
  }
}

/** Start or stop, tempo stepper and slider, tap tempo, beats per bar and one light per beat. */
export function MetronomeControl({ bpm, beatsPerBar, tempo, changed, onReset, metronome, onBpm, onBeats, onTap }: Props) {
  const { running, beat, error, toggle } = metronome
  return (
    <div className="song-control song-metronome" role="group" aria-label="Metronome">
      <span className="song-control-label">
        Metronome
        <span className="metro-origin" role="status">
          {tempo.looking ? 'Looking up the song tempo' : `${tempo.bpm} BPM ${tempo.origin}`}
        </span>
        {changed && (
          <button type="button" className="btn btn-sm metro-song" onClick={onReset}>
            Reset to {tempo.bpm}
          </button>
        )}
      </span>
      <div className="song-stepper">
        <button type="button" className={`btn${running ? ' btn-accent' : ''}`} aria-pressed={running} onClick={toggle}>
          {running ? 'Stop' : 'Start'} <kbd className="hint">M</kbd>
        </button>
        <button type="button" className="btn btn-icon" disabled={bpm <= MIN_BPM} aria-label="Slower" onClick={() => onBpm(bpm - 1)}>
          −
        </button>
        <output className="song-stepper-value metro-bpm" aria-label="Beats per minute">
          {bpm} <span className="muted small">BPM</span>
        </output>
        <button type="button" className="btn btn-icon" disabled={bpm >= MAX_BPM} aria-label="Faster" onClick={() => onBpm(bpm + 1)}>
          +
        </button>
        <button type="button" className="btn btn-sm" aria-label="Half tempo" disabled={bpm / 2 < MIN_BPM} onClick={() => onBpm(bpm / 2)}>
          ½×
        </button>
        <button type="button" className="btn btn-sm" aria-label="Double tempo" disabled={bpm * 2 > MAX_BPM} onClick={() => onBpm(bpm * 2)}>
          2×
        </button>
        <button type="button" className="btn" onClick={onTap}>
          Tap <kbd className="hint">T</kbd>
        </button>
        <select
          className="select metro-beats"
          aria-label="Beats per bar"
          value={String(beatsPerBar)}
          onChange={(e) => onBeats(Number(e.currentTarget.value))}
        >
          {BEAT_CHOICES.map((n) => (
            <option key={n} value={String(n)}>
              {n}/4
            </option>
          ))}
        </select>
      </div>
      <input
        className="metro-slider"
        type="range"
        min={MIN_BPM}
        max={MAX_BPM}
        value={bpm}
        aria-label="Tempo"
        onChange={(e) => onBpm(clampBpm(Number(e.currentTarget.value)))}
      />
      <div className="metro-dots" aria-hidden="true">
        {Array.from({ length: beatsPerBar }, (_, i) => (
          <span key={i} className={`metro-dot${i === 0 ? ' is-accent' : ''}${running && beat === i ? ' is-on' : ''}`} />
        ))}
      </div>
      {error && (
        <div className="notice notice-error small" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
