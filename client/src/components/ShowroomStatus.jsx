import { useSite } from '../context/SiteContext'
import { useShowroomStatus } from '../hooks/useShowroomStatus'
import { showroomDayName } from '../lib/showroomStatus'

// "Open now, until 7 PM" or "Closed, opens Saturday at 11 AM", in Damascus time.
// Renders nothing if the time can't be read; the hours line is shown anyway.
// A filled dot means open and an empty ring closed, so colour is never the only cue.
export default function ShowroomStatus({ className = '' }) {
  const { t, tf, language } = useSite()
  const status = useShowroomStatus()
  if (!status) return null

  let text = t('openNowUntil')
  if (!status.open) {
    const day = status.opensInDays === 0
      ? t('showroomToday')
      : status.opensInDays === 1
        ? t('showroomTomorrow')
        : showroomDayName(status.opensDay, language)
    if (!day) return null
    text = tf('closedOpens', { day })
  }

  return (
    <p className={`flex items-center gap-2 ${className}`}>
      <span
        aria-hidden="true"
        className={`inline-block h-2 w-2 shrink-0 rounded-full ${status.open ? 'bg-current' : 'border border-current'}`}
      />
      <span>{text}</span>
    </p>
  )
}
