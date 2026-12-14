import { useMemo, useRef, useState } from 'react'
import { useHotkeys } from '../../../app/keys'
import { Fretboard, type FretMark } from '../../../components/Fretboard/Fretboard'
import { Staff, type NoteTone } from '../../../components/Staff/Staff'
import { getAudioContext, playNote } from '../../../lib/audio/synth'
import type { MelodyCard } from '../../../lib/learn/cards'
import { checkTap, gradeMistakes, timingScore, type TimingScore } from '../../../lib/learn/check'
import { onsetIndexes, onsetQuarters, quartersOf, type FretPosition } from '../../../lib/learn/notation'
import { Feedback, useAnswer, type DrillProps } from '../parts'
import { useMicMatch } from '../useMic'

const DEMO_BPM = 80

/** Plays the melody at 80 bpm so the player knows how it should sound. */
function playDemo(card: MelodyCard, a4: number): void {
  const ctx = getAudioContext()
  const spq = 60 / DEMO_BPM
  const onsets = onsetQuarters(card.notes)
  onsetIndexes(card.notes).forEach((noteIndex, i) => {
    const note = card.notes[noteIndex]!
    const when = ctx.currentTime + 0.1 + onsets[i]! * spq
    playNote(note.midi[0]!, { when, duration: Math.max(0.5, quartersOf(note) * spq * 1.2), a4 })
  })
}

function resultText(timing: TimingScore, mistakes: number): string {
  const wrong = mistakes === 0 ? 'No wrong notes.' : `${mistakes} wrong ${mistakes === 1 ? 'note' : 'notes'}.`
  return `Timing ${timing.percent}% at your tempo of ${timing.bpm} bpm. ${wrong}`
}

/** Notes in sequence. Each one is confirmed by microphone or tap, then the timing is scored. */
export function MelodyDrill(props: DrillProps<MelodyCard>) {
  const { card, settings, mic, frets, onExit } = props
  const { phase, answer, finish } = useAnswer(props.onDone, false)
  const onsets = useMemo(() => onsetIndexes(card.notes), [card])
  const [pos, setPos] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [wrongTap, setWrongTap] = useState<FretPosition | null>(null)
  const [timing, setTiming] = useState<TimingScore | null>(null)
  const [audioError, setAudioError] = useState('')
  const timesRef = useRef<number[]>([])
  const asking = phase === 'ask'
  const target = asking ? (card.notes[onsets[pos] ?? -1]?.midi[0] ?? null) : null

  const hear = () => {
    try {
      playDemo(card, settings.a4)
    } catch {
      setAudioError('This browser cannot play sound.')
    }
  }

  const confirm = () => {
    timesRef.current = [...timesRef.current, performance.now()]
    setWrongTap(null)
    if (pos + 1 < onsets.length) return setPos(pos + 1)
    const score = timingScore(onsetQuarters(card.notes), timesRef.current)
    const grade = gradeMistakes(mistakes)
    setTiming(score)
    answer(grade !== 'wrong', grade, false)
    if (grade === 'wrong') hear()
  }

  useMicMatch(
    mic,
    target,
    settings.a4,
    (event) => {
      if (event === 'match') confirm()
      else if (event === 'wrong') setMistakes((m) => m + 1)
    },
    pos,
  )

  const onTap = (string: number, fret: number) => {
    if (target === null) return
    if (checkTap(string, fret, { midi: target, string, fret })) return confirm()
    setWrongTap({ string, fret })
    setMistakes((m) => m + 1)
  }

  useHotkeys({ escape: onExit, toggle: asking ? hear : finish })

  const tones: Record<number, NoteTone> = Object.fromEntries(
    onsets.slice(0, asking ? pos : onsets.length).map((noteIndex) => [noteIndex, 'correct' as const]),
  )
  const marks: FretMark[] = wrongTap ? [{ ...wrongTap, tone: 'wrong' }] : []

  return (
    <div className="learn-drill">
      <p className="learn-prompt">
        {card.title}. Play the marked note. {mic.status === 'on' ? 'The microphone listens.' : 'Tap it on the fretboard.'}
      </p>
      <Feedback phase={phase} onNext={finish}>
        <span>{timing ? resultText(timing, mistakes) : ''}</span>
      </Feedback>
      <Staff
        notes={card.notes}
        keySignature={card.key}
        timeSignature={card.time}
        showTab={settings.showTab}
        highlight={asking ? onsets[pos] : undefined}
        tones={tones}
        label={`Melody: ${card.title}`}
      />
      {audioError && <p className="notice notice-error">{audioError}</p>}
      {asking && (
        <>
          <div className="row learn-actions">
            <span className="muted small">
              Note {pos + 1} of {onsets.length}
              {mistakes > 0 ? `, ${mistakes} wrong` : ''}
            </span>
            <button type="button" className="btn btn-sm" onClick={hear}>
              Hear it <span className="hint">Space</span>
            </button>
          </div>
          <Fretboard fromFret={frets[0]} toFret={frets[1]} marks={marks} onTap={onTap} lowStringBottom={settings.lowStringBottom} />
        </>
      )}
    </div>
  )
}
