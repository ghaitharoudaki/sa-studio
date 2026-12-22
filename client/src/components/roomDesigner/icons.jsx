// Line icons for the room designer, drawn on a 24 px grid.
const PATHS = {
  couch1: <><path d="M7 11V8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" /><path d="M5 11a2 2 0 0 1 2 2v2h10v-2a2 2 0 1 1 4 0v5H3v-5a2 2 0 0 1 2-2z" /><path d="M6 18v2M18 18v2" /></>,
  couch2: <><path d="M4 10V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2M12 6v9" /><path d="M3 10a2 2 0 0 1 2 2v3h14v-3a2 2 0 1 1 4 0v6H1v-6a2 2 0 0 1 2-2z" /><path d="M4 18v2M20 18v2" /></>,
  plant: <><path d="M8 15h8l-1 6H9z" /><path d="M12 15V8M12 11c-4 0-6-2-6-6 4 0 6 2 6 6zM12 9c0-4 2-6 6-6 0 4-2 6-6 6z" /></>,
  planter: <><path d="M3 14h18v6H3z" /><path d="M8 14V8M16 14V8M8 10c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4zM16 10c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4zM12 14V6" /></>,
  coffeeTable: <><ellipse cx="12" cy="9" rx="9" ry="3" /><path d="M6 11.500V18M18 11.500V18M12 12v7" /></>,
  sideTable: <><path d="M5 7h14v3H5zM7 10v10M17 10v10M7 16h10" /></>,
  rug: <><path d="M6 7h15l-3 10H3z" /><path d="M8.5 9.500h9l-1.5 5H7z" /></>,
  lamp: <><path d="M12 2v7M7 15a5 5 0 0 1 10 0zM10.5 18a1.5 1.5 0 0 0 3 0" /></>,
  rotateLeft: <><path d="M4 9a8 8 0 1 1 1.8 8.4" /><path d="M4 4v5h5" /></>,
  rotateRight: <><path d="M20 9a8 8 0 1 0-1.8 8.4" /><path d="M20 4v5h-5" /></>,
  duplicate: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  remove: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
  undo: <><path d="M9 5L4 10l5 5" /><path d="M4 10h10a6 6 0 0 1 0 12h-3" transform="translate(0 -2)" /></>,
  zoomIn: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.400M11 8v6M8 11h6" /></>,
  zoomOut: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.400M8 11h6" /></>,
  reset: <><path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z" /><path d="M12 12l8-4.500M12 12v9M12 12L4 7.5" /></>,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  left: <path d="M19 12H5M11 6l-6 6 6 6" />,
  right: <path d="M5 12h14M13 6l6 6-6 6" />,
}

export default function RoomIcon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}
