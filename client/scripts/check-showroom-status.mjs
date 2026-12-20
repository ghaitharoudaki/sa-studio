// Checks the showroom open/closed logic against fixed Damascus times.
// Run: node scripts/check-showroom-status.mjs   (from client/)
import assert from 'node:assert/strict'
import { getShowroomStatus, showroomDayName } from '../src/lib/showroomStatus.js'

// Week of 18 to 24 December 2026: Friday the 18th, Saturday the 19th, Thursday the 24th.
// Damascus is UTC+3 all year.
const at = (iso) => new Date(`${iso}+03:00`)

const cases = [
  ['Fri 12:00 is closed and opens Saturday', at('2026-12-18T12:00:00'), { open: false, opensDay: 'saturday', opensAt: '11:00', opensInDays: 1 }],
  ['Sat 10:59 is closed and opens today', at('2026-12-19T10:59:00'), { open: false, opensDay: 'saturday', opensAt: '11:00', opensInDays: 0 }],
  ['Sat 11:00 is open', at('2026-12-19T11:00:00'), { open: true, closesAt: '19:00' }],
  ['Thu 18:59 is open', at('2026-12-24T18:59:00'), { open: true, closesAt: '19:00' }],
  ['Thu 19:00 is closed and opens Saturday', at('2026-12-24T19:00:00'), { open: false, opensDay: 'saturday', opensAt: '11:00', opensInDays: 2 }],
  ['Sun 21:00 is closed and opens tomorrow', at('2026-12-20T21:00:00'), { open: false, opensDay: 'monday', opensAt: '11:00', opensInDays: 1 }],
  // Same moment written in UTC: the visitor's own time zone must not matter.
  ['07:59 UTC on Saturday is 10:59 in Damascus', new Date('2026-12-19T07:59:00Z'), { open: false, opensDay: 'saturday', opensAt: '11:00', opensInDays: 0 }],
]

for (const [label, date, expected] of cases) {
  assert.deepEqual(getShowroomStatus(date), expected, label)
  console.log(`ok  ${label}`)
}

assert.equal(getShowroomStatus(new Date('not a date')), null, 'an invalid date returns null')
console.log('ok  an invalid date returns null')

assert.equal(showroomDayName('saturday', 'en'), 'Saturday')
assert.equal(showroomDayName('saturday', 'ar'), 'السبت')
console.log('ok  day names in English and Arabic')

console.log(`\n${cases.length + 2} checks passed`)
