// The importer's server side, kept free of Vercel specifics so it can be
// tested with plain Node. Only signed-in admins may use it.

import { ADAPTERS } from './adapters.js'
import { getBrand, publicBrandList } from './brands.js'
import { ImportError, safeFetch } from './fetcher.js'
import { cleanProduct } from './clean.js'
import { DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY } from '../../src/lib/supabaseDefaults.js'

const supabaseUrl = () => process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL
const supabaseKey = () => process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY

export async function requireAdmin(authorization = '', fetchImpl = fetch) {
  const token = String(authorization).replace(/^Bearer\s+/i, '').trim()
  if (!token) throw new ImportError('Sign in as an admin to use the importer.', 401)
  let res
  try {
    res = await fetchImpl(`${supabaseUrl()}/auth/v1/user`, {
      headers: { apikey: supabaseKey(), Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw new ImportError('Could not check your admin session. Try again.', 503)
  }
  if (!res.ok) throw new ImportError('Your admin session expired. Sign in again and retry.', 401)
  const user = await res.json()
  if (user?.app_metadata?.role !== 'admin') throw new ImportError('This account is not allowed to import fabrics.', 403)
  return user
}

const brandOrThrow = (id) => {
  const brand = getBrand(String(id || ''))
  if (!brand) throw new ImportError('Unknown brand.')
  return brand
}

// action: brands | collection | product | image
export async function handleImport({ action, brand: brandId, query, url, collection }) {
  if (action === 'brands') return { json: { brands: publicBrandList() } }

  const brand = brandOrThrow(brandId)
  const adapter = ADAPTERS[brand.adapter]

  if (action === 'collection') {
    const text = String(query || '').trim().slice(0, 500)
    if (!text) throw new ImportError('Type a collection name or paste a link.')
    return { json: await adapter.collection(brand, text) }
  }

  if (action === 'product') {
    if (!url) throw new ImportError('Missing product link.')
    const product = await adapter.product(brand, String(url), String(collection || '').slice(0, 120))
    return { json: { product: cleanProduct(product) } }
  }

  if (action === 'image') {
    if (!url) throw new ImportError('Missing image link.')
    const image = await safeFetch(String(url), {
      allowedHosts: [...new Set([...(brand.imageHosts || []), ...brand.hosts])],
      kind: 'image',
    })
    return { bytes: image.bytes, type: image.type }
  }

  throw new ImportError('Unknown action.')
}
