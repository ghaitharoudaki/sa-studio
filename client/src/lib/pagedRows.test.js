import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchAllRows } from './pagedRows.js'

const table = (total) => {
  const rows = Array.from({ length: total }, (_, id) => id)
  return async (from, to) => ({ data: rows.slice(from, to + 1), count: total, error: null })
}

for (const total of [0, 1, 1000, 1001, 2350]) {
  test(`loads all ${total} rows once, in order`, async () => {
    const { data, error } = await fetchAllRows(table(total))
    assert.equal(error, null)
    assert.deepEqual(data, Array.from({ length: total }, (_, id) => id))
  })
}

test('a page that fails is an error, not a shorter list', async () => {
  const page = table(2350)
  const result = await fetchAllRows((from, to) => (from === 2000 ? { data: null, error: new Error('down') } : page(from, to)))
  assert.equal(result.data, null)
  assert.equal(result.error.message, 'down')
})
