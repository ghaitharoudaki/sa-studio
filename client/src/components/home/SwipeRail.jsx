import { Children, useEffect, useRef, useState } from 'react'

// Phone: a swipe row that snaps card by card, with page dots under it (like Arte).
// Desktop (lg): a 3-column grid, no dots. The row follows dir, so in Arabic it
// starts at the right edge. Dots are decorative: every card stays reachable by Tab.
const RAIL = [
  '-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 scroll-px-5',
  'sm:-mx-8 sm:px-8 sm:scroll-px-8',
  '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  'lg:mx-auto lg:grid lg:max-w-[1040px] lg:grid-cols-3 lg:gap-12 lg:overflow-visible lg:px-0',
].join(' ')

export default function SwipeRail({ children, className = '', busy = false }) {
  const railRef = useRef(null)
  const count = Children.count(children)
  const [active, setActive] = useState(0)
  const [scrollable, setScrollable] = useState(false)

  useEffect(() => {
    const rail = railRef.current
    if (!rail) return undefined

    const update = () => {
      const max = rail.scrollWidth - rail.clientWidth
      setScrollable(max > 1)
      if (max <= 1 || count < 2) {
        setActive(0)
        return
      }
      // scrollLeft is negative in RTL; the distance from the start edge is what counts.
      const progress = Math.min(1, Math.abs(rail.scrollLeft) / max)
      setActive(Math.round(progress * (count - 1)))
    }

    update()
    rail.addEventListener('scroll', update, { passive: true })
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null
    observer?.observe(rail)
    return () => {
      rail.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [count])

  return (
    <div className={className}>
      <ul ref={railRef} role="list" className={RAIL} aria-busy={busy || undefined}>
        {children}
      </ul>
      {scrollable && count > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2 lg:hidden" aria-hidden="true">
          {Array.from({ length: count }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all duration-300 ${index === active
                ? 'w-8 bg-[var(--text-primary)]'
                : 'w-1.5 bg-[var(--border-strong)]'}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
