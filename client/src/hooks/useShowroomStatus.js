import { useEffect, useState } from 'react'
import { getShowroomStatus } from '../lib/showroomStatus'

// The showroom's open/closed status, checked again every minute while shown.
export function useShowroomStatus() {
  const [status, setStatus] = useState(() => getShowroomStatus())

  useEffect(() => {
    const timer = window.setInterval(() => setStatus(getShowroomStatus()), 60 * 1000)
    return () => window.clearInterval(timer)
  }, [])

  return status
}
