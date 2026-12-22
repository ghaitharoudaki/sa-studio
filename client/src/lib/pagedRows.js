// The database returns at most 1,000 rows per request, without saying that
// more exist. This asks for the first page with a total count, then fetches
// the remaining pages together.
export const PAGE_ROWS = 1000

// getPage(from, to) resolves to { data, count, error }, like a supabase-js
// query with .range(from, to) and { count: 'exact' }. The query needs an order
// with no ties, or rows can be skipped or repeated between pages.
export async function fetchAllRows(getPage) {
  const first = await getPage(0, PAGE_ROWS - 1)
  if (first.error) return { data: null, error: first.error }
  const rows = first.data || []
  const starts = []
  for (let from = PAGE_ROWS; from < (first.count || 0); from += PAGE_ROWS) starts.push(from)
  const rest = await Promise.all(starts.map((from) => getPage(from, from + PAGE_ROWS - 1)))
  const failed = rest.find((page) => page.error)
  if (failed) return { data: null, error: failed.error }
  return { data: [...rows, ...rest.flatMap((page) => page.data || [])], error: null }
}
