// The WhatsApp message for a room from the room designer: its size, then each
// fabric or wallpaper in each chosen colour once, with what it covers and its
// link.
import { fabricPageUrl } from './fabricUrl.js'
import { findColour } from './roomColours.js'
import { PIECES, WALLS, wallFrame } from './roomPlan.js'

const COPY = {
  en: {
    intro: "Hello, I designed a room on your website and I'd like to book a session at your showroom to go through it.",
    size: ({ width, length, height }) => `Room: ${width} m wide, ${length} m long, ${height} m high.`,
    none: "I haven't chosen the fabrics yet and would like your advice.",
    collection: (name) => ` (${name} collection)`,
    colour: (name) => ` in ${name}`,
    pieces: {
      couch1: 'one-seat couch', couch2: 'two-seat couch', couch3: 'three-seat couch', ottoman: 'footstool', diningChair: 'dining chair', bedSingle: 'single bed', bed: 'double bed',
      pillow: 'pillow', bedPillow: 'bed pillow',
    },
    walls: { back: 'back wall', right: 'right wall', front: 'front wall', left: 'left wall' },
    curtains: (wall, size) => `curtains for the window on the ${wall} (${size})`,
    metres: 'm',
    comma: ', ',
  },
  ar: {
    intro: 'مرحباً، صمّمت غرفة على موقعكم وأرغب بحجز جلسة في صالة العرض لمناقشتها.',
    size: ({ width, length, height }) => `الغرفة: العرض ${width} م، الطول ${length} م، الارتفاع ${height} م.`,
    none: 'لم أختر الأقمشة بعد وأرغب بنصيحتكم.',
    collection: (name) => ` (مجموعة ${name})`,
    colour: (name) => ` بلون ${name}`,
    pieces: {
      couch1: 'كنبة لشخص واحد', couch2: 'كنبة لشخصين', couch3: 'كنبة لثلاثة أشخاص', ottoman: 'مسند قدمين', diningChair: 'كرسي طعام', bedSingle: 'سرير مفرد', bed: 'سرير مزدوج',
      pillow: 'وسادة', bedPillow: 'وسادة سرير',
    },
    walls: { back: 'الجدار الخلفي', right: 'الجدار الأيمن', front: 'الجدار الأمامي', left: 'الجدار الأيسر' },
    curtains: (wall, size) => `ستائر للنافذة على ${wall} (${size})`,
    metres: 'م',
    comma: '، ',
  },
}

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1)

// coloursById: Map of fabric id → its colours, for the lists that have loaded.
export function roomBookingMessage(room, fabrics = [], language = 'en', coloursById = new Map()) {
  const copy = COPY[language] || COPY.en
  const { size, walls, items } = room
  const known = new Map(fabrics.map((fabric) => [String(fabric.id), fabric]))
  const uses = new Map()
  // The entry for a cover, or null if its fabric has left the catalogue. A
  // colour that has been removed counts as the main one.
  const usesOf = (cover) => {
    const fabric = cover && known.get(cover.fabricId)
    if (!fabric) return null
    const colours = coloursById.get(cover.fabricId)
    const colour = cover.colour && (!colours || findColour(colours, cover.colour)) ? cover.colour : ''
    const key = JSON.stringify([cover.fabricId, colour])
    if (!uses.has(key)) uses.set(key, { fabric, colour, pieces: {}, places: [] })
    return uses.get(key)
  }
  const count = (cover, piece) => {
    const entry = usesOf(cover)
    if (entry) entry.pieces[piece] = (entry.pieces[piece] || 0) + 1
  }
  const measure = (width, height) => `${width} × ${height} ${copy.metres}`

  for (const item of items) {
    if (item.cover) count(item.cover, item.type)
    for (const pillow of item.pillows || []) if (pillow) count(pillow, PIECES[item.type].pillowsMatch ? 'pillow' : 'bedPillow')
    if (item.curtains) usesOf(item.curtains.cover)?.places.push(copy.curtains(copy.walls[item.wall], measure(item.width, item.height)))
  }
  for (const wall of WALLS) {
    if (walls[wall].kind === 'wallpaper') usesOf(walls[wall])?.places.push(`${copy.walls[wall]} (${measure(wallFrame(size, wall).length, size.height)})`)
  }

  const blocks = [...uses.values()].map(({ fabric, colour, pieces, places }, index) => {
    const covers = [...Object.entries(pieces).map(([piece, total]) => `${copy.pieces[piece]} × ${total}`), ...places]
    return [
      `${index + 1}. ${fabric.name}${colour ? copy.colour(colour) : ''}${fabric.collection ? copy.collection(fabric.collection) : ''}`,
      capitalise(covers.join(copy.comma)),
      fabricPageUrl(fabric, language),
    ].join('\n')
  })

  return [`${copy.intro}\n${copy.size(size)}`, ...(blocks.length ? blocks : [copy.none])].join('\n\n')
}
