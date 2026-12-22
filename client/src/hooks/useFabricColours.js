import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchFabricColors } from '../data/fabrics'

// The colours of the fabrics with these ids, fetched once each.
// Returns coloursById (a Map with an entry for each list that has loaded),
// failedIds (a Set), retry, which asks again for the ones that failed, and
// load, which fetches one fabric's colours before it is used.
export function useFabricColours(ids) {
  const [lists, setLists] = useState({})
  const [failed, setFailed] = useState({})
  const [attempt, setAttempt] = useState(0)
  const wanted = ids.join('\n')

  useEffect(() => {
    let cancelled = false
    for (const id of wanted.split('\n').filter(Boolean)) {
      if (lists[id] || failed[id]) continue
      fetchFabricColors(id, { throwOnError: true }).then(
        (colours) => !cancelled && setLists((current) => ({ ...current, [id]: colours })),
        () => !cancelled && setFailed((current) => ({ ...current, [id]: true })),
      )
    }
    return () => {
      cancelled = true
    }
    // Only a new fabric or a retry starts a fetch; a list arriving doesn't.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, attempt])

  const coloursById = useMemo(() => new Map(Object.entries(lists)), [lists])
  const failedIds = useMemo(() => new Set(Object.keys(failed)), [failed])
  const retry = useCallback(() => {
    setFailed({})
    setAttempt((count) => count + 1)
  }, [])
  const load = useCallback(async (id) => {
    const colours = await fetchFabricColors(id, { throwOnError: true })
    setLists((current) => ({ ...current, [id]: colours }))
    return colours
  }, [])
  return { coloursById, failedIds, retry, load }
}
