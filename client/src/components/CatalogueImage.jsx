import { useState } from 'react'
import { getWebpSource } from '../data/fabrics'
import { thumbUrlFor } from '../lib/thumbs'

// A catalogue photo for cards, swatches and lists. Uses the small copy in
// fabric-images/thumbs/ and falls back to the original photo if the copy is
// missing, so nothing breaks before every photo has one.
export default function CatalogueImage({ src, alt = '', loading = 'lazy', className, ...rest }) {
  const thumb = thumbUrlFor(src)
  const [failedThumb, setFailedThumb] = useState('')
  const useThumb = Boolean(thumb) && failedThumb !== thumb
  const webp = useThumb ? '' : getWebpSource(src)

  const img = (
    <img
      src={useThumb ? thumb : src}
      alt={alt}
      loading={loading}
      decoding="async"
      className={className}
      onError={useThumb ? () => setFailedThumb(thumb) : undefined}
      {...rest}
    />
  )
  if (!webp) return img
  return (
    <picture>
      <source srcSet={webp} type="image/webp" />
      {img}
    </picture>
  )
}
