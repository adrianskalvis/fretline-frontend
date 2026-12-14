import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Song } from '@shared/types'
import { useHotkeys } from '../../app/keys'
import { hrefFor, navigate } from '../../app/router'
import { NotationView } from '../../components/NotationView/NotationView'
import { findChord } from '../../lib/chords/library'
import { useRecord, useSettings } from '../../lib/storage/hooks'
import {
  DEFAULT_FONT_INDEX,
  DEFAULT_SPEED_INDEX,
  FONT_SIZES,
  MAX_CAPO,
  MAX_TRANSPOSE,
  MIN_TRANSPOSE,
  SCROLL_SPEEDS,
  SOURCE_LABELS,
  clamp,
  embedUrl,
  shapeFor,
  tuningText,
} from '../../lib/songs/display'
import { httpsUrl, isSavedSong, saveSong, unsaveSong, type SavedSong } from '../../lib/songs/library'
import { chordsInOrder, shiftChord, viewSheet, viewShift, type SheetView } from '../../lib/songs/sheet'
import { ChordPopover, type PopoverTarget } from './ChordPopover'
import { ChordStrip } from './ChordStrip'
import { Sheet } from './Sheet'
import { clampBpm, DEFAULT_BEATS } from '../../lib/audio/tempo'
import { MetronomeControl, useTap } from './Metronome'
import { SongControls, type ViewSettings } from './SongControls'
import { useAutoScroll } from './useAutoScroll'
import { useMetronome } from './useMetronome'
import { useSongTempo } from './useSongTempo'
import { useReadingChord } from './useReadingChord'

interface Props {
  song: Song
  videoId?: string
  /** Papildu bloks zem virsraksta, piemēram, admina audio un strumming. */
  extra?: ReactNode
}

function initialSettings(song: Song, saved: SavedSong | undefined): ViewSettings {
  return {
    transpose: saved?.transpose ?? 0,
    capo: saved?.capo ?? song.capo ?? 0,
    simplify: saved?.simplify ?? false,
    fontIndex: DEFAULT_FONT_INDEX,
    speedIndex: DEFAULT_SPEED_INDEX,
  }
}

function limit(settings: ViewSettings): ViewSettings {
  return {
    transpose: clamp(settings.transpose, MIN_TRANSPOSE, MAX_TRANSPOSE),
    capo: clamp(settings.capo, 0, MAX_CAPO),
    simplify: settings.simplify,
    fontIndex: clamp(settings.fontIndex, 0, FONT_SIZES.length - 1),
    speedIndex: clamp(settings.speedIndex, 0, SCROLL_SPEEDS.length - 1),
  }
}

function Header({ song, settings, preferFlats }: { song: Song; settings: ViewSettings; preferFlats: boolean }) {
  const sourceHref = httpsUrl(song.sourceUrl)
  const tuning = tuningText(song, preferFlats)
  const key = song.key ? shiftChord(song.key, settings.transpose) : null
  return (
    <header className="song-head">
      <h1 className="page-title song-title">{song.title}</h1>
      {song.artist && <p className="song-artist">{song.artist}</p>}
      <p className="song-facts muted small">
        {key && <span>Key {key}</span>}
        {song.kind !== 'notation' && <span>{settings.capo > 0 ? `Capo fret ${settings.capo}` : 'No capo'}</span>}
        <span>Tuning {tuning}</span>
        {sourceHref ? (
          <a href={sourceHref} target="_blank" rel="noopener noreferrer">
            {SOURCE_LABELS[song.source]} ↗
          </a>
        ) : (
          <span>{SOURCE_LABELS[song.source]}</span>
        )}
      </p>
    </header>
  )
}

export function SongView({ song, videoId, extra }: Props) {
  const [app] = useSettings()
  const savedRaw = useRecord<unknown>('songs', song.id)
  const saved = isSavedSong(savedRaw) ? savedRaw : undefined
  const [settings, setSettings] = useState(() => initialSettings(song, saved))
  const [scrolling, setScrolling] = useState(false)
  const [hovered, setHovered] = useState<string | null>(null)
  const [popover, setPopover] = useState<PopoverTarget | null>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const isNotation = song.kind === 'notation' && song.track !== undefined
  const songTempo = useSongTempo(song)
  // Null follows the song's default tempo. A number is the user's own choice, kept until Reset.
  const [userBpm, setUserBpm] = useState<number | null>(() => saved?.bpm ?? null)
  const bpm = userBpm ?? songTempo.bpm
  const [beatsPerBar, setBeatsPerBar] = useState(DEFAULT_BEATS)
  const setBpm = useCallback((next: number) => setUserBpm(clampBpm(next)), [])
  const resetBpm = useCallback(() => setUserBpm(null), [])
  const metronome = useMetronome(bpm, beatsPerBar)
  const tap = useTap(setBpm)
  const video = embedUrl(videoId)

  const view: SheetView = useMemo(
    () => ({
      transpose: settings.transpose,
      capo: settings.capo,
      sourceCapo: song.capo ?? 0,
      simplify: settings.simplify,
      ...(app.preferFlats ? { preferFlats: true } : {}),
    }),
    [settings.transpose, settings.capo, settings.simplify, song.capo, app.preferFlats],
  )
  const sections = useMemo(() => viewSheet(song.sections ?? [], view), [song.sections, view])
  const chords = useMemo(() => chordsInOrder(sections), [sections])
  const reading = useReadingChord(sheetRef, sections)
  // Source shapes are keyed by source names, valid only while names are not shifted.
  const sourceShapes = viewShift(view) % 12 === 0 ? song.shapes : undefined
  const shapeOf = useCallback(
    (name: string) => shapeFor(name, (n) => findChord(n)?.shapes[0] ?? null, sourceShapes),
    [sourceShapes],
  )

  const change = useCallback((patch: Partial<ViewSettings>) => setSettings((s) => limit({ ...s, ...patch })), [])
  const toggleScroll = useCallback(() => setScrolling((v) => !v), [])
  const stopScroll = useCallback(() => setScrolling(false), [])
  const closePopover = useCallback(() => setPopover(null), [])
  const showChord = useCallback((name: string, anchor: HTMLElement) => {
    const r = anchor.getBoundingClientRect()
    setPopover({ name, rect: { left: r.left, top: r.top, bottom: r.bottom, width: r.width }, scrollY: window.scrollY })
  }, [])

  useAutoScroll(scrolling, SCROLL_SPEEDS[settings.speedIndex]!, stopScroll)

  // A saved song keeps its transpose, capo and simplify choice in the library record.
  useEffect(() => {
    if (!saved) return
    const same =
      saved.transpose === settings.transpose &&
      saved.capo === settings.capo &&
      saved.simplify === settings.simplify &&
      (saved.bpm ?? null) === userBpm
    if (same) return
    const { bpm: _old, ...rest } = saved
    saveSong({
      ...rest,
      transpose: settings.transpose,
      capo: settings.capo,
      simplify: settings.simplify,
      ...(userBpm !== null ? { bpm: userBpm } : {}),
    })
  }, [saved, settings.transpose, settings.capo, settings.simplify, userBpm])

  const toggleSaved = () => {
    if (saved) return unsaveSong(song.id)
    saveSong({
      song,
      ...(videoId ? { videoId } : {}),
      transpose: settings.transpose,
      capo: settings.capo,
      simplify: settings.simplify,
      ...(userBpm !== null ? { bpm: userBpm } : {}),
      savedAt: Date.now(),
    })
  }

  useHotkeys({
    up: () => !isNotation && change({ transpose: settings.transpose + 1 }),
    down: () => !isNotation && change({ transpose: settings.transpose - 1 }),
    prev: () => change({ speedIndex: settings.speedIndex - 1 }),
    next: () => change({ speedIndex: settings.speedIndex + 1 }),
    toggle: toggleScroll,
    escape: () => (popover ? closePopover() : scrolling ? stopScroll() : navigate('songs')),
    keys: { m: metronome.toggle, t: tap },
  })

  return (
    <div className={`page song-view${isNotation || chords.length === 0 ? '' : ' has-strip'}`}>
      <div className="page-head">
        <a className="btn btn-sm" href={hrefFor('songs')}>
          Back <kbd className="hint">Esc</kbd>
        </a>
        <button type="button" className={`btn btn-sm${saved ? '' : ' btn-primary'}`} aria-pressed={saved !== undefined} onClick={toggleSaved}>
          {saved ? 'Remove from library' : 'Save'}
        </button>
      </div>
      <Header song={song} settings={settings} preferFlats={app.preferFlats} />
      {extra}
      {video && (
        <div className="song-video">
          <iframe
            src={video}
            title={`YouTube video for ${song.title}`}
            loading="lazy"
            allow="encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
      <SongControls settings={settings} chordControls={!isNotation} scrolling={scrolling} onChange={change} onToggleScroll={toggleScroll}>
        <MetronomeControl
          bpm={bpm}
          beatsPerBar={beatsPerBar}
          tempo={songTempo}
          changed={userBpm !== null && userBpm !== songTempo.bpm}
          onReset={resetBpm}
          metronome={metronome}
          onBpm={setBpm}
          onBeats={setBeatsPerBar}
          onTap={tap}
        />
      </SongControls>

      {isNotation ? (
        <NotationView track={song.track!} showTab={app.showTab} />
      ) : sections.length === 0 ? (
        <div className="notice">This song has no chords or tab to show.</div>
      ) : (
        <div ref={sheetRef} style={{ '--sheet-size': `${FONT_SIZES[settings.fontIndex]}px` } as CSSProperties}>
          <Sheet sections={sections} onChord={showChord} onHover={setHovered} />
        </div>
      )}

      {!isNotation && (
        <ChordStrip chords={chords} active={hovered ?? reading} shapeOf={shapeOf} lowStringBottom={app.lowStringBottom} onChord={showChord} />
      )}
      {popover && (
        <ChordPopover target={popover} shape={shapeOf(popover.name)} lowStringBottom={app.lowStringBottom} onClose={closePopover} />
      )}
    </div>
  )
}
