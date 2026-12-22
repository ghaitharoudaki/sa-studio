import { useEffect, useState } from 'react'
import { fabricPageUrl } from '../lib/booking'
import { fabricDetailCopy } from '../lib/fabricDetailCopy'
import { fabricTitle } from '../seo/siteMeta'

// Opens the phone's own share list; where there is none, copies the link.
export default function ShareButton({ fabric, language }) {
  const { d, df } = fabricDetailCopy(language)
  const url = fabricPageUrl(fabric, language)
  const label = df('share', { name: fabric.name })
  const copiedText = d('shareCopied')
  const [note, setNote] = useState('')

  useEffect(() => {
    if (note !== copiedText) return undefined
    const timer = window.setTimeout(() => setNote(''), 4000)
    return () => window.clearTimeout(timer)
  }, [note, copiedText])

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: fabricTitle(fabric, language), url })
        return
      } catch (error) {
        if (error.name === 'AbortError') return // closed without choosing anyone
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setNote(copiedText)
    } catch {
      setNote(`${d('shareFailed')} ${url}`)
    }
  }

  return (
    <>
      <button type="button" className="fd-share" onClick={share} aria-label={label} title={label}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
        </svg>
      </button>
      <span role="status" className="fd-share-note">{note}</span>
    </>
  )
}
