import { METER_RANGE_CENTS } from '../../lib/tuner/filters'
import { IN_TUNE_CENTS } from '../../lib/tuner/inTune'

const WIDTH = 320
const HEIGHT = 196
const CX = WIDTH / 2
const CY = 178
const RADIUS = 146
/** The needle swings this many degrees either side of straight up. */
const SWEEP_DEG = 60
const TICK_STEP_CENTS = 10

function angleFor(cents: number): number {
  return (cents / METER_RANGE_CENTS) * SWEEP_DEG
}

/** Point on a circle around the pivot. 0 degrees is straight up, positive is clockwise. */
function point(radius: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [CX + radius * Math.sin(rad), CY - radius * Math.cos(rad)]
}

function arcPath(radius: number, fromCents: number, toCents: number): string {
  const [x0, y0] = point(radius, angleFor(fromCents))
  const [x1, y1] = point(radius, angleFor(toCents))
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

const TICKS: readonly number[] = Array.from(
  { length: (2 * METER_RANGE_CENTS) / TICK_STEP_CENTS + 1 },
  (_, i) => -METER_RANGE_CENTS + i * TICK_STEP_CENTS,
)

function Tick({ cents }: { cents: number }) {
  const major = cents === 0 || Math.abs(cents) === METER_RANGE_CENTS
  const [x0, y0] = point(RADIUS - (cents === 0 ? 22 : major ? 14 : 9), angleFor(cents))
  const [x1, y1] = point(RADIUS, angleFor(cents))
  return <line className={`tuner-tick${cents === 0 ? ' is-center' : ''}`} x1={x0} y1={y0} x2={x1} y2={y1} />
}

function TickLabel({ cents }: { cents: number }) {
  const [x, y] = point(RADIUS + 14, angleFor(cents))
  const text = cents === 0 ? '0' : cents > 0 ? `+${cents}` : `−${-cents}`
  return (
    <text className="tuner-tick-label" x={x} y={y} textAnchor="middle" dominantBaseline="middle">
      {text}
    </text>
  )
}

export interface MeterProps {
  /** Smoothed position in cents. Null while nothing is heard. */
  needle: number | null
  inTune: boolean
}

/** Arc meter from -50 to +50 cents. The needle is one line rotated around the pivot by CSS. */
export function Meter({ needle, inTune }: MeterProps) {
  const active = needle !== null
  const deg = angleFor(needle ?? 0)
  const state = !active ? ' is-idle' : inTune ? ' is-in-tune' : ''
  const label = active ? `Meter: ${Math.round(needle)} cents` : 'Meter: no note heard'
  return (
    <svg className={`tuner-meter${state}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
      <path className="tuner-arc" d={arcPath(RADIUS, -METER_RANGE_CENTS, METER_RANGE_CENTS)} />
      <path className="tuner-zone" d={arcPath(RADIUS, -IN_TUNE_CENTS, IN_TUNE_CENTS)} />
      {TICKS.map((cents) => (
        <Tick key={cents} cents={cents} />
      ))}
      {[-METER_RANGE_CENTS, 0, METER_RANGE_CENTS].map((cents) => (
        <TickLabel key={cents} cents={cents} />
      ))}
      <g className="tuner-needle" style={{ transform: `rotate(${deg.toFixed(2)}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
        <line x1={CX} y1={CY} x2={CX} y2={CY - RADIUS + 26} />
      </g>
      <circle className="tuner-pivot" cx={CX} cy={CY} r="7" />
    </svg>
  )
}
