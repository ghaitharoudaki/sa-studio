// Loads the viewer's GLB models once per session. A failed load is forgotten,
// so "Try again" fetches it again.
import { use } from 'react'
import { TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

// The site's Content-Security-Policy allows blob: images (img-src) but not
// blob: fetches (connect-src). In Chrome, GLTFLoader decodes embedded
// textures with fetch() + createImageBitmap, which the CSP would block, so
// this plugin switches it to the <img>-based TextureLoader.
function imageElementTextures(parser) {
  const loader = new TextureLoader(parser.options.manager)
  loader.setCrossOrigin(parser.options.crossOrigin)
  loader.setRequestHeader(parser.options.requestHeader)
  parser.textureLoader = loader
  return { name: 'SA_image_element_textures' }
}

let gltfLoader = null
const models = new Map()

export function loadModel(url) {
  if (!models.has(url)) {
    if (!gltfLoader) gltfLoader = new GLTFLoader().register(imageElementTextures)
    const promise = gltfLoader.loadAsync(url)
    promise.catch(() => models.delete(url))
    models.set(url, promise)
  }
  return models.get(url)
}

// Suspends until the model has loaded; throws to the nearest error boundary
// if it fails.
export const useModel = (url) => use(loadModel(url))
