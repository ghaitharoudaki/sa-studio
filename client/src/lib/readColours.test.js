import test from 'node:test'
import assert from 'node:assert/strict'
import { detectColourMap } from './readColours.js'

// Stand-ins for the browser: a photo's colour is its file name, and any photo
// named "broken" fails to load.
const PIXELS = { beige: [216, 199, 168], red: [168, 36, 47] }
globalThis.Image = class {
  naturalWidth = 8
  naturalHeight = 8
  set src(value) {
    this.name = value.split('.')[0]
    setTimeout(() => (this.name === 'broken' ? this.onerror() : this.onload()))
  }
}
globalThis.document = {
  createElement: () => {
    let name
    return {
      getContext: () => ({
        drawImage: (image) => { name = image.name },
        getImageData: () => ({ data: Uint8ClampedArray.from(Array(64).fill([...PIXELS[name], 255]).flat()) }),
      }),
    }
  },
}

test('reads the main photo and the colourways', async () => {
  assert.deepEqual(await detectColourMap({ image: 'beige.jpg', colours: [{ image: 'red.jpg' }] }), { beige: '', red: 'red.jpg' })
})

test('one photo that fails to load leaves the fabric unsorted, so it is tried again', async () => {
  assert.equal(await detectColourMap({ image: 'beige.jpg', colours: [{ image: 'broken.jpg' }, { image: 'red.jpg' }] }), null)
})

test('no photos: nothing to sort', async () => {
  assert.equal(await detectColourMap({ image: '' }), null)
})
