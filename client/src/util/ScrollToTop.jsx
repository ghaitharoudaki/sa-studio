import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Scroll to the top when the page changes. Filter, sort and "Show more"
// only change the query string, so they keep the visitor's place.
export default function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}
