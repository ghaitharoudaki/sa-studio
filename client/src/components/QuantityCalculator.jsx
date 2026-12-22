import { useId, useState } from 'react'
import { fabricDetailCopy } from '../lib/fabricDetailCopy'
import { quantityMessage, whatsappLink } from '../lib/booking'
import { estimateQuantity, parseMetres } from '../lib/quantity'

const metres = (cm) => String(Math.round(cm) / 100)
const AMOUNT = { roll: 'quantityRolls', panel: 'quantityPanels', metre: 'quantityMetres' }

// "How much do I need?" on the fabric page. `basis` comes from quantityBasis().
export default function QuantityCalculator({ fabric, colorName, basis, language }) {
  const { d, df } = fabricDetailCopy(language)
  const id = useId()
  const [typed, setTyped] = useState({ width: '', height: '' })
  const width = parseMetres(typed.width)
  const height = parseMetres(typed.height)
  const result = width && height ? estimateQuantity(basis, width, height) : null
  const curtain = basis.use === 'curtain'
  const size = { width: metres(basis.width), length: metres(basis.length) }

  const amount = result?.amount ? df(AMOUNT[basis.sold], { n: result.amount }) : ''
  const details = !result ? [] : result.tooTall ? [df('quantityTooTall', size)] : [
    basis.sold === 'roll' && df('quantityRollSize', size),
    basis.sold === 'panel' && df('quantityPanelSize', size),
    result.strips > 0 && df('quantityStrips', { n: result.strips, width: size.width }),
    curtain && d('quantityFullness'),
    basis.sold !== 'panel' && !basis.repeatKnown && d('quantityNoRepeat'),
  ].filter(Boolean)
  const message = result && quantityMessage(fabric, {
    sizes: df(curtain ? 'quantitySizesCurtain' : 'quantitySizesWall', { width: metres(width), height: metres(height) }),
    estimate: amount,
    colorName,
    language,
  })

  const field = (name, label, valid) => {
    // Wait for a second character, so "0" on the way to "0.9" isn't called wrong.
    const wrong = typed[name].trim().length > 1 && !valid
    return (
      <div className="fd-quantity-field">
        <label htmlFor={`${id}-${name}`}>{label}</label>
        <input
          id={`${id}-${name}`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          dir="ltr"
          maxLength={6}
          value={typed[name]}
          onChange={(event) => setTyped((current) => ({ ...current, [name]: event.target.value }))}
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? `${id}-${name}-error` : undefined}
        />
        {wrong && <p id={`${id}-${name}-error`} className="fd-quantity-error">{d('quantityInvalid')}</p>}
      </div>
    )
  }

  return (
    <section className="fd-quantity" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{d('quantityTitle')}</h2>
      <p>{d(curtain ? 'quantityIntroCurtain' : 'quantityIntroWall')}</p>
      <div className="fd-quantity-fields">
        {field('width', d('quantityWidth'), width)}
        {field('height', d('quantityHeight'), height)}
      </div>
      <div role="status">
        {amount && <p className="fd-quantity-amount">{amount}</p>}
        {details.map((line) => <p key={line}>{line}</p>)}
      </div>
      <p className="fd-quantity-note"><strong>{d('quantityNoteTitle')}</strong> {d('quantityNote')}</p>
      {message && (
        <a href={whatsappLink(message)} target="_blank" rel="noreferrer" className="fd-quantity-send">{d('quantitySend')}</a>
      )}
    </section>
  )
}
