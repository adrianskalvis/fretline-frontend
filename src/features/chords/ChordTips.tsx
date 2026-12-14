import { hrefFor } from '../../app/router'
import { ChordDiagram } from '../../components/ChordDiagram/ChordDiagram'
import { getChordTips } from '../../lib/api/fretline'
import { decodeShape } from '../../lib/chords/library'
import { useApi } from '../../lib/api/useApi'
import { useSettings } from '../../lib/storage/hooks'

/** Admina pievienotie akordi ar padomu. Ja serveris neatbild, sadaļa vienkārši nerādās. */
export function ChordTips() {
  const [state] = useApi(getChordTips, 'chord-tips')
  const [settings] = useSettings()
  if (state.status !== 'ready' || state.data.length === 0) return null
  return (
    <>
      <h2 className="section-title">Fretline tips</h2>
      <div className="chord-tips">
        {state.data.map((tip) => (
          <a key={tip.id} className="card card-link chord-tip" href={hrefFor('chords', [tip.name])}>
            <ChordDiagram name={tip.name} shape={decodeShape(tip.shape)} lowStringBottom={settings.lowStringBottom} />
            <span className="small chord-tip-text">{tip.tip}</span>
          </a>
        ))}
      </div>
    </>
  )
}
