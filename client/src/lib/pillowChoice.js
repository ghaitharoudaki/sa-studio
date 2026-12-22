// What the pillow in the Borders 3D preview is covered in: one of a few plain
// colours, or a catalogue fabric in one of its colours. A fabric's colour is
// kept by name, as in the room designer (see roomColours.js). Pure functions.
export const PLAIN_PILLOWS = [
  { id: 'natural', colour: '#BDB3A3', labelKey: 'view3dPillowNatural' },
  { id: 'white', colour: '#EFEAE0', labelKey: 'view3dPillowWhite' },
  { id: 'charcoal', colour: '#5B5955', labelKey: 'view3dPillowCharcoal' },
  { id: 'green', colour: '#5C7363', labelKey: 'view3dPillowGreen' },
  { id: 'burgundy', colour: '#84383C', labelKey: 'view3dPillowBurgundy' },
  { id: 'blue', colour: '#46566B', labelKey: 'view3dPillowBlue' },
]

export const DEFAULT_PILLOW = { plain: 'natural', fabricId: '', colour: '' }

export const plainPillow = (id) => PLAIN_PILLOWS.find((plain) => plain.id === id) || PLAIN_PILLOWS[0]

// Reads a saved choice. Anything unusable gives the default pillow.
export function parsePillow(text) {
  try {
    const saved = JSON.parse(text)
    const word = (value) => (typeof value === 'string' ? value : '')
    const fabricId = word(saved?.fabricId)
    return { plain: plainPillow(saved?.plain).id, fabricId, colour: fabricId ? word(saved?.colour) : '' }
  } catch {
    return DEFAULT_PILLOW
  }
}
