import { useEffect, useRef, useState } from 'react'
import { colourFilterReady, ensureAdminSession, fetchColourPhotos, saveColourGroups } from '../data/fabrics'
import { detectColourMap } from '../lib/readColours'
import { mapLimit } from '../lib/brandImport'
import { useSite } from '../context/SiteContext'


// Admin: sorts fabrics that have no colours for the filter yet, or all of them
// again once the colour rules have changed. Each one is saved as soon as it is
// read, and the next run carries on with what is left.
// shortcut: sorting all again starts over if the page is closed; store a rules
// version with each fabric if the rules start changing often.
export default function ColourSorter({ fabrics, onSorted }) {
  const { t, tf } = useSite()
  const [progress, setProgress] = useState(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const stopRef = useRef(false)
  const sortedRef = useRef(new Set())
  const sortable = fabrics.filter((fabric) => !fabric.color_groups_edited && fabric.image)
  const waiting = sortable.filter((fabric) => !fabric.color_groups)

  // A sort takes a while: each fabric is read as it is when its turn comes.
  const latestRef = useRef(fabrics)
  useEffect(() => { latestRef.current = fabrics }, [fabrics])

  // Leaving the page or being signed out stops the downloads.
  useEffect(() => () => { stopRef.current = true }, [])

  if (!colourFilterReady() || !sortable.length) return null

  const run = async (queue) => {
    const total = queue.length
    stopRef.current = false
    setError('')
    setRunning(true)
    setProgress({ done: 0, total, failed: 0 })
    let done = 0
    let failed = 0
    try {
      const { error: sessionError } = await ensureAdminSession()
      if (sessionError) throw sessionError
      await mapLimit(queue, 2, async (queued) => {
        if (stopRef.current) return
        const fabric = latestRef.current.find(({ id }) => id === queued.id) || queued
        const photos = await fetchColourPhotos([fabric.id])
        const map = await detectColourMap({ image: fabric.image, colours: photos.get(fabric.id) })
        if (map) {
          const { saved, error: saveError } = await saveColourGroups(fabric.id, map)
          if (saveError) throw saveError
          sortedRef.current.add(fabric.id)
          if (saved) onSorted(fabric.id, map)
        } else {
          failed += 1
        }
        window.dispatchEvent(new Event('sa-admin-busy'))
        done += 1
        setProgress({ done, total, failed })
      })
    } catch (err) {
      // Stop at the first database error: the rest would fail the same way.
      stopRef.current = true
      console.error('Colour sorting error:', err)
      setError(err.message)
    } finally {
      setRunning(false)
    }
  }

  const runAgain = () => {
    const left = sortable.filter((fabric) => !sortedRef.current.has(fabric.id))
    if (!left.length) sortedRef.current.clear()
    run(left.length ? left : sortable)
  }

  return (
    <section className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 border border-cream-dark bg-cream p-4 text-sm" aria-label={t('colourSortTitle')}>
      <div className="min-w-[220px] flex-1">
        <p className="text-charcoal">{running || !waiting.length ? t('colourSortTitle') : tf('colourSortWaiting', { n: waiting.length })}</p>
        <p className="mt-1 text-xs text-charcoal-light" role="status">
          {progress
            ? `${tf('colourSortProgress', { done: progress.done, total: progress.total })}${progress.failed ? ` · ${tf('colourSortFailed', { n: progress.failed })}` : ''}`
            : t(waiting.length ? 'colourSortHelp' : 'colourSortAgainHelp')}
        </p>
        {error && <p className="mt-1 text-xs text-red-700" role="alert">{error}</p>}
      </div>
      {running ? (
        <button type="button" onClick={() => { stopRef.current = true }} className="min-h-[44px] border border-forest px-5 text-xs uppercase tracking-[0.12em] text-forest">{t('colourSortStop')}</button>
      ) : (
        <>
          {waiting.length > 0 && (
            <button type="button" onClick={() => run(waiting)} className="min-h-[44px] bg-forest px-5 text-xs uppercase tracking-[0.12em] text-white hover:bg-forest-light">{t('colourSortStart')}</button>
          )}
          {waiting.length < sortable.length && (
            <button type="button" onClick={runAgain} className="min-h-[44px] border border-forest px-5 text-xs uppercase tracking-[0.12em] text-forest">{t('colourSortAgain')}</button>
          )}
        </>
      )}
    </section>
  )
}
