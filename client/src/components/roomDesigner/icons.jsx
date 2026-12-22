// Line icons for the room designer, drawn on a 24 px grid.
const PATHS = {
  couch1: <><path d="M7 11V8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" /><path d="M5 11a2 2 0 0 1 2 2v2h10v-2a2 2 0 1 1 4 0v5H3v-5a2 2 0 0 1 2-2z" /><path d="M6 18v2M18 18v2" /></>,
  couch2: <><path d="M4 10V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2M12 6v9" /><path d="M3 10a2 2 0 0 1 2 2v3h14v-3a2 2 0 1 1 4 0v6H1v-6a2 2 0 0 1 2-2z" /><path d="M4 18v2M20 18v2" /></>,
  plant: <><path d="M8 15h8l-1 6H9z" /><path d="M12 15V8M12 11c-4 0-6-2-6-6 4 0 6 2 6 6zM12 9c0-4 2-6 6-6 0 4-2 6-6 6z" /></>,
  planter: <><path d="M3 14h18v6H3z" /><path d="M8 14V8M16 14V8M8 10c-2.5 0-4-1.5-4-4 2.5 0 4 1.5 4 4zM16 10c2.5 0 4-1.5 4-4-2.5 0-4 1.5-4 4zM12 14V6" /></>,
  coffeeTable: <><ellipse cx="12" cy="9" rx="9" ry="3" /><path d="M6 11.5V18M18 11.5V18M12 12v7" /></>,
  sideTable: <><path d="M5 7h14v3H5zM7 10v10M17 10v10M7 16h10" /></>,
  rug: <><path d="M6 7h15l-3 10H3z" /><path d="M8.5 9.5h9l-1.5 5H7z" /></>,
  lamp: <><path d="M12 2v7M7 15a5 5 0 0 1 10 0zM10.5 18a1.5 1.5 0 0 0 3 0" /></>,
  couch3: <><path d="M4 10V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2M9.5 6v9M14.5 6v9" /><path d="M3 10a2 2 0 0 1 2 2v3h14v-3a2 2 0 1 1 4 0v6H1v-6a2 2 0 0 1 2-2z" /><path d="M4 18v2M20 18v2" /></>,
  ottoman: <><rect x="4" y="9" width="16" height="7" rx="2.5" /><path d="M7 16v3M17 16v3" /></>,
  diningChair: <><path d="M8 3h8v7H8zM8 10v3M16 10v3" /><path d="M6.5 13h11v2.5h-11zM8 15.5V21M16 15.5V21" /></>,
  bed: <><path d="M4 11V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5" /><path d="M7 11V8.5h4V11M13 11V8.5h4V11M3 11h18v7H3zM3 14h18M4 18v2M20 18v2" /></>,
  diningTable: <path d="M2.5 8h19v2.5h-19zM5 10.5V19M19 10.5V19" />,
  tvUnit: <><rect x="5" y="3" width="14" height="9" rx="1" /><path d="M12 12v3M3 15h18v4H3zM9 15v4M15 15v4M5 19v2M19 19v2" /></>,
  bookcase: <><path d="M5 3h14v18H5zM5 9h14M5 15h14" /><path d="M8 9V5M10.5 9V5M13 9l1.5-3.8M8 15v-4M16 15v-4M13.5 15v-4M9 21v-4M11.5 21v-4" /></>,
  floorLamp: <><path d="M8.5 3h7l2 6h-11zM12 9v11M8.5 20.5h7" /></>,
  window: <><path d="M5 3h14v17H5zM12 3v17M5 11.5h14M3 20.5h18" /></>,
  door: <><path d="M6 3h12v18H6zM4 21h16" /><path d="M14.5 12v1" /></>,
  wallTv: <><rect x="3" y="6" width="18" height="11" rx="1.5" /><path d="M9 13.5l3-3" /></>,
  picture: <><rect x="4" y="5" width="16" height="14" rx="1" /><path d="M6.5 16l3.5-5 2.5 3 2-2 3 4M15.5 8.5h.01" /></>,
  rotateLeft: <><path d="M4 9a8 8 0 1 1 1.8 8.4" /><path d="M4 4v5h5" /></>,
  rotateRight: <><path d="M20 9a8 8 0 1 0-1.8 8.4" /><path d="M20 4v5h-5" /></>,
  duplicate: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  remove: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
  // Turning a piece: a block with an arrow over it, so it can't be mistaken for turning the view.
  turnLeft: <><rect x="7" y="12" width="10" height="8" rx="1.5" /><path d="M5 9.5C6.5 6 9 4.5 12 4.5s5.5 1.5 7 5" /><path d="M4.5 5v4.5H9" /></>,
  turnRight: <><rect x="7" y="12" width="10" height="8" rx="1.5" /><path d="M19 9.5C17.5 6 15 4.5 12 4.5S6.5 6 5 9.5" /><path d="M19.5 5v4.5H15" /></>,
  locked: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3M12 14.5v2" /></>,
  unlocked: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.5-1.9M12 14.5v2" /></>,
  bedSingle: <><path d="M7 11V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v5" /><path d="M9.5 11V8.5h5V11M6 11h12v7H6zM6 14h12M7 18v2M17 18v2" /></>,
  closet: <><path d="M5 3h14v17H5zM12 3v17M7 20v1.5M17 20v1.5M10 10.5v2.5M14 10.5v2.5" /></>,
  desk: <><path d="M2.5 7h19v2.5h-19zM4.5 9.5V19M12.5 9.5h7V19h-7zM12.5 14h7M15.5 11.8h1M15.5 16.5h1" /></>,
  undo: <><path d="M9 5L4 10l5 5" /><path d="M4 10h10a6 6 0 0 1 0 12h-3" transform="translate(0 -2)" /></>,
  zoomIn: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.4M11 8v6M8 11h6" /></>,
  zoomOut: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.4M8 11h6" /></>,
  reset: <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></>,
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
