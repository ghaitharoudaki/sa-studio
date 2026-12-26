const CACHE_NAME = 'sa-studio-v5'
// Catalogue photos from Supabase Storage. Every file there gets a new name and
// is never overwritten, so a saved copy never goes stale. Keeping them here
// means a returning visitor doesn't download the same photo again, even for
// older photos whose storage cache time is only an hour.
const IMAGE_CACHE = 'sa-studio-images-v1'
const IMAGE_CACHE_MAX = 400
const STORAGE_IMAGES = '/storage/v1/object/public/fabric-images/'
const isStorageImage = (url) => url.hostname.endsWith('.supabase.co') && url.pathname.startsWith(STORAGE_IMAGES)

const trimImageCache = async () => {
  const cache = await caches.open(IMAGE_CACHE)
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - IMAGE_CACHE_MAX)).map((key) => cache.delete(key)))
}

// Fetched with CORS (storage allows any origin) so the copy isn't an opaque
// response, which browsers count as several MB against the storage quota.
const storageImage = async (request) => {
  const cache = await caches.open(IMAGE_CACHE)
  const cached = await cache.match(request.url)
  if (cached) return cached
  const response = await fetch(request.url, { mode: 'cors', credentials: 'omit' })
  if (response.ok && response.type === 'cors') {
    await cache.put(request.url, response.clone())
    trimImageCache()
  }
  return response
}
const APP_SHELL = ['/', '/favicon.ico']

// Pages are fetched network-first so a new deploy (including security fixes)
// reaches returning visitors straight away; the cached shell is only an
// offline fallback. Fingerprinted build assets, static images and the 3D
// models (versioned file names) are safe to serve cache-first. Pages
// (including the admin area) are never stored, and other cross-origin requests
// (Supabase API, auth, uploads) are left alone.
const isCacheableAsset = (url) => url.pathname.startsWith('/assets/') || url.pathname.startsWith('/images/') || url.pathname.startsWith('/models/')

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME && key !== IMAGE_CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (isStorageImage(url)) {
    event.respondWith(storageImage(request).catch(() => fetch(request)))
    return
  }
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/')))
    return
  }

  if (!isCacheableAsset(url)) return

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone()
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
      }
      return response
    })),
  )
})
