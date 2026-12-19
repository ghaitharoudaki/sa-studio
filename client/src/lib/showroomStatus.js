// Is the Abou Rummaneh showroom open right now, in Damascus time?
// Hours: Saturday to Thursday 11:00–19:00, closed Friday.
// No imports, so `node client/scripts/check-showroom-status.mjs` can test it.

export const SHOWROOM_TIME_ZONE = 'Asia/Damascus'
export const SHOWROOM_OPENS_AT = '11:00'
export const SHOWROOM_CLOSES_AT = '19:00'

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const CLOSED_DAYS = new Set(['friday'])

const toMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

const OPEN_MINUTE = toMinutes(SHOWROOM_OPENS_AT)
const CLOSE_MINUTE = toMinutes(SHOWROOM_CLOSES_AT)

const damascusClock = new Intl.DateTimeFormat('en-US', {
  timeZone: SHOWROOM_TIME_ZONE,
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// Weekday and minutes since midnight in Damascus for a given moment.
const readDamascusTime = (now) => {
  const parts = damascusClock.formatToParts(now)
  const part = (type) => parts.find((item) => item.type === type)?.value
  const day = String(part('weekday') || '').toLowerCase()
  const hour = Number(part('hour'))
  const minute = Number(part('minute'))
  if (!DAYS.includes(day) || !Number.isInteger(hour) || !Number.isInteger(minute)) {
    throw new Error('Unreadable Damascus time')
  }
  return { day, minutes: hour * 60 + minute }
}

/**
 * { open: true, closesAt: '19:00' }
 * { open: false, opensDay: 'saturday', opensAt: '11:00', opensInDays: 0 | 1 | 2… }
 * null when the time cannot be read (the page then shows only the hours line).
 * opensInDays is 0 when it opens later today and 1 when it opens tomorrow.
 */
export function getShowroomStatus(now = new Date()) {
  try {
    const { day, minutes } = readDamascusTime(now)
    const openToday = !CLOSED_DAYS.has(day)

    if (openToday && minutes >= OPEN_MINUTE && minutes < CLOSE_MINUTE) {
      return { open: true, closesAt: SHOWROOM_CLOSES_AT }
    }
    if (openToday && minutes < OPEN_MINUTE) {
      return { open: false, opensDay: day, opensAt: SHOWROOM_OPENS_AT, opensInDays: 0 }
    }

    const today = DAYS.indexOf(day)
    for (let offset = 1; offset <= DAYS.length; offset += 1) {
      const next = DAYS[(today + offset) % DAYS.length]
      if (!CLOSED_DAYS.has(next)) {
        return { open: false, opensDay: next, opensAt: SHOWROOM_OPENS_AT, opensInDays: offset }
      }
    }
    return null
  } catch {
    return null
  }
}

// Weekday name in the page language ("Saturday", "السبت"). Uses a fixed week
// (7 January 2024 was a Sunday) so daylight saving can never shift the day.
export function showroomDayName(day, language = 'en') {
  const index = DAYS.indexOf(day)
  if (index < 0) return ''
  try {
    const locale = language === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US'
    return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: SHOWROOM_TIME_ZONE })
      .format(new Date(Date.UTC(2024, 0, 7 + index, 12)))
  } catch {
    return ''
  }
}
