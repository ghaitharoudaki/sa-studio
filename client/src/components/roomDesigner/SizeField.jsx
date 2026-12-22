// A slider and a box for the same measurement in metres. Typing only takes
// effect once it is in range; leaving the box settles it.
import { useState } from 'react'
import { useSite } from '../../context/SiteContext'
import { roomCopy } from '../../lib/roomCopy'

export default function SizeField({ id, label, min, max, value, onChange }) {
  const { language } = useSite()
  const { c, cf } = roomCopy(language)
  const [draft, setDraft] = useState(null)
  const settle = () => {
    const number = Number(draft)
    if (draft !== null && draft !== '' && Number.isFinite(number)) onChange(number)
    setDraft(null)
  }
  return (
    <div className="room-size">
      <label htmlFor={id}>{label} <small>{cf('sizeRange', { min, max })}</small></label>
      <span className="room-size-box">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step="0.05"
          value={draft ?? Math.round(value * 100) / 100}
          onChange={(event) => {
            const text = event.target.value
            const number = Number(text)
            setDraft(text)
            if (text !== '' && number >= min && number <= max) onChange(number)
          }}
          onBlur={settle}
          onKeyDown={(event) => event.key === 'Enter' && settle()}
        />
        <span aria-hidden="true">{c('metres')}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step="0.05"
        value={value}
        aria-label={label}
        aria-valuetext={`${value} ${c('metres')}`}
        onChange={(event) => {
          setDraft(null)
          onChange(Number(event.target.value))
        }}
      />
    </div>
  )
}
