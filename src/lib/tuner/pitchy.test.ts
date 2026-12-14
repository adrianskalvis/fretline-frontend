import { PitchDetector } from 'pitchy'
import { describe, expect, test } from 'vitest'
import { freqToNote, noteLabel } from '../music/notes'
import { PRESET_TUNINGS } from '../music/tunings'
import { nearestString } from './strings'

const SAMPLE_RATE = 48000
/** Same frame size as the microphone listener. */
const FRAME = 4096

/** Naive sawtooth, -1 to 1. Rich in overtones like a plucked string. */
function sawtooth(freq: number, length: number, sampleRate: number): Float32Array {
  const out = new Float32Array(length)
  for (let i = 0; i < length; i++) {
    const phase = (i * freq) / sampleRate
    out[i] = 2 * (phase - Math.floor(phase)) - 1
  }
  return out
}

function detect(freq: number): [number, number] {
  const detector = PitchDetector.forFloat32Array(FRAME)
  return detector.findPitch(sawtooth(freq, FRAME, SAMPLE_RATE), SAMPLE_RATE)
}

describe('pitchy on synthetic strings', () => {
  test('reads a 110 Hz sawtooth as A2 within 1 cent', () => {
    const [freq, clarity] = detect(110)

    const note = freqToNote(freq)

    expect(noteLabel(note.midi)).toBe('A2')
    expect(Math.abs(note.cents)).toBeLessThan(1)
    expect(clarity).toBeGreaterThan(0.9)
  })

  test('reads a 73.42 Hz sawtooth as D2 within 1 cent (Drop D low string)', () => {
    const dropD = PRESET_TUNINGS.find((t) => t.id === 'drop-d')!
    const [freq, clarity] = detect(73.42)

    const note = freqToNote(freq)
    const match = nearestString(freq, dropD.notes, 440)

    expect(noteLabel(note.midi)).toBe('D2')
    expect(Math.abs(note.cents)).toBeLessThan(1)
    expect(match?.index).toBe(0)
    expect(clarity).toBeGreaterThan(0.9)
  })
})
