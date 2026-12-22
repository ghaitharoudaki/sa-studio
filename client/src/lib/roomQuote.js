// The WhatsApp message for a room from the room designer: its size, then each
// fabric or wallpaper once, with the couches and walls it covers and its link.
import { fabricPageUrl } from './fabricUrl.js'
import { WALLS } from './roomPlan.js'

const COPY = {
  en: {
    intro: "Hello, I designed a room on your website and I'd like a quote.",
    size: ({ width, length, height }) => `Room: ${width} m wide, ${length} m long, ${height} m high.`,
    none: "I haven't chosen the fabrics yet and would like your advice.",
    collection: (name) => ` (${name} collection)`,
    pieces: { couch1: 'one-seat couch', couch2: 'two-seat couch' },
    walls: { back: 'back wall', right: 'right wall', front: 'front wall', left: 'left wall' },
    metres: 'm',
    comma: ', ',
  },
  ar: {
    intro: 'مرحباً، صمّمت غرفة على موقعكم وأرغب بعرض سعر.',
    size: ({ width, length, height }) => `الغرفة: العرض ${width} م، الطول ${length} م، الارتفاع ${height} م.`,
    none: 'لم أختر الأقمشة بعد وأرغب بنصيحتكم.',
    collection: (name) => ` (مجموعة ${name})`,
    pieces: { couch1: 'كنبة لشخص واحد', couch2: 'كنبة لشخصين' },
    walls: { back: 'الجدار الخلفي', right: 'الجدار الأيمن', front: 'الجدار الأمامي', left: 'الجدار الأيسر' },
    metres: 'م',
    comma: '، ',
  },
}

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export function roomQuoteMessage(room, fabrics = [], language = 'en') {
  const copy = COPY[language] || COPY.en
  const { size, walls, items } = room
  const known = new Map(fabrics.map((fabric) => [String(fabric.id), fabric]))
  const uses = new Map()
  const usesOf = (fabricId) => {
    if (!known.has(fabricId)) return null
    if (!uses.has(fabricId)) uses.set(fabricId, { pieces: {}, walls: [] })
    return uses.get(fabricId)
  }

  for (const { type, fabricId } of items) {
    const entry = copy.pieces[type] && usesOf(fabricId)
    if (entry) entry.pieces[type] = (entry.pieces[type] || 0) + 1
  }
  for (const wall of WALLS) {
    const entry = walls[wall].kind === 'wallpaper' && usesOf(walls[wall].fabricId)
    if (!entry) continue
    const across = wall === 'back' || wall === 'front' ? size.width : size.length
    entry.walls.push(`${copy.walls[wall]} (${across} × ${size.height} ${copy.metres})`)
  }

  const blocks = [...uses].map(([fabricId, entry], index) => {
    const fabric = known.get(fabricId)
    const covers = [...Object.entries(entry.pieces).map(([type, count]) => `${copy.pieces[type]} × ${count}`), ...entry.walls]
    return [
      `${index + 1}. ${fabric.name}${fabric.collection ? copy.collection(fabric.collection) : ''}`,
      capitalise(covers.join(copy.comma)),
      fabricPageUrl(fabric, language),
    ].join('\n')
  })

  return [`${copy.intro}\n${copy.size(size)}`, ...(blocks.length ? blocks : [copy.none])].join('\n\n')
}
