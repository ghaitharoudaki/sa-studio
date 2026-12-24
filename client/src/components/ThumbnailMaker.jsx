import { useEffect, useRef, useState } from 'react'
import { ensureAdminSession, fetchColourPhotos, fetchThumbPaths, uploadThumb } from '../data/fabrics'
import { mapLimit } from '../lib/brandImport'
import { loadCroppableImage } from '../lib/swatchImage'
import { encodeThumb, photosWithoutThumb } from '../lib/thumbs'

// Admin: makes the small card copies (thumbs/<name>.webp) for photos saved
// before thumbnails existed. New uploads get theirs straight away. Copies
// already there are skipped, so it can be run again at any time; closing the
// page just stops it.
export default function ThumbnailMaker({ fabrics }) {
  const [progress, setProgress] = useState(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const stopRef = useRef(false)

  useEffect(() => () => { stopRef.current = true }, [])

  if (!fabrics.length) return null

  const run = async () => {
    stopRef.current = false
    setError('')
    setRunning(true)
    let made = 0
    let skipped = 0
    let failed = 0
    let done = 0
    try {
      const { error: sessionError } = await ensureAdminSession()
      if (sessionError) throw sessionError

      // Every main photo, extra photo and colour photo, once each.
      // Ids go in the request address, so ask for 80 fabrics at a time.
      const colourPhotos = new Map()
      const ids = fabrics.map(({ id }) => id)
      for (let start = 0; start < ids.length; start += 80) {
        const batch = await fetchColourPhotos(ids.slice(start, start + 80))
        batch.forEach((photos, id) => colourPhotos.set(id, photos))
      }
      const urls = new Set()
      fabrics.forEach((fabric) => {
        ;[fabric.image, ...(fabric.images || [])].forEach((url) => url && urls.add(url))
        ;(colourPhotos.get(fabric.id) || []).forEach(({ image }) => image && urls.add(image))
      })
      // Look up the copies first: a photo that has one is never downloaded.
      const { missing, present } = photosWithoutThumb(urls, await fetchThumbPaths())
      const total = missing.length + present
      skipped = present
      done = present
      setProgress({ done, total, made, skipped, failed })

      await mapLimit(missing, 3, async (url) => {
        if (stopRef.current) return
        try {
          const image = await loadCroppableImage(url)
          const blob = await encodeThumb(image)
          if (blob.type !== 'image/webp') throw new Error('This browser cannot make WebP images. Use Chrome or Edge.')
          const { created, error: uploadError } = await uploadThumb(url, blob)
          if (uploadError) throw uploadError
          if (created) made += 1
          else skipped += 1
        } catch (err) {
          failed += 1
          console.warn('Thumbnail failed for', url, err)
          if (/WebP/.test(err.message || '')) {
            stopRef.current = true
            setError(err.message)
          }
        }
        done += 1
        window.dispatchEvent(new Event('sa-admin-busy'))
        setProgress({ done, total, made, skipped, failed })
      })
    } catch (err) {
      console.error('Thumbnail run error:', err)
      setError(err.message)
    } finally {
      setRunning(false)
    }
  }

  return (
    <section className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 border border-cream-dark bg-cream p-4 text-sm" aria-label="Thumbnails">
      <div className="min-w-[220px] flex-1">
        <p className="text-charcoal">Thumbnails for the catalogue cards</p>
        <p className="mt-1 text-xs text-charcoal-light" role="status">
          {progress
            ? `${progress.done} of ${progress.total} photos checked · ${progress.made} made · ${progress.skipped} already there${progress.failed ? ` · ${progress.failed} failed` : ''}`
            : 'Makes a small copy of every photo that has none yet, so the catalogue loads faster. Safe to run again.'}
        </p>
        {error && <p className="mt-1 text-xs text-red-700" role="alert">{error}</p>}
      </div>
      {running ? (
        <button type="button" onClick={() => { stopRef.current = true }} className="min-h-[44px] border border-forest px-5 text-xs uppercase tracking-[0.12em] text-forest">Stop</button>
      ) : (
        <button type="button" onClick={run} className="min-h-[44px] bg-forest px-5 text-xs uppercase tracking-[0.12em] text-white hover:bg-forest-light">Make thumbnails</button>
      )}
    </section>
  )
}
