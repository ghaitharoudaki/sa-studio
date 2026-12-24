import { useEffect, useRef, useState } from 'react'
import { colourFilterReady, createFabric, uploadFabricImage, updateFabric, validateFabricImage, saveColourGroups, saveFabricColors, fetchFabricColors, optimizeImageFile, uploadSwatchImage } from '../data/fabrics'
import { COLOUR_DOTS, COLOUR_ORDER, colourLabel } from '../lib/colourGroups'
import { detectColourMap } from '../lib/readColours'
import CategoryPicker from './CategoryPicker'
import SwatchCropper from './SwatchCropper'
import { useSite } from '../context/SiteContext'
import { defaultRepeatCm } from '../lib/swatch'
import { encodeSwatch, loadCroppableImage, MIN_SWATCH_PX } from '../lib/swatchImage'
import { getSpecTranslationKey } from '../lib/i18nHelpers'

const DEFAULT_SPECS = ['Width', 'Height', 'Weight', 'Material']

const initialForm = {
  name: '',
  reference: '',
  collection: '',
  categories: [],
  description: '',
  featured: false,
  image: '',
  images: [],
  specs: { Width: '', Height: '', Weight: '', Material: '' },
  swatch_image: '',
  pattern_repeat_cm: '',
  swatch_source: '',
  swatch_crop: null,
  color_groups: null,
  color_groups_edited: false,
}

const getForm = (fabric) => fabric ? {
  name: fabric.name || '',
  reference: fabric.reference || '',
  collection: fabric.collection || '',
  categories: fabric.categories?.length ? fabric.categories : (fabric.category ? [fabric.category] : []),
  description: fabric.description || '',
  featured: fabric.featured === true,
  image: fabric.image || '',
  images: fabric.images?.length ? fabric.images : (fabric.image ? [fabric.image] : []),
  specs: {
    Width: '',
    Height: '',
    Weight: '',
    Material: '',
    ...(fabric.specs || {}),
  },
  swatch_image: fabric.swatch_image || '',
  pattern_repeat_cm: fabric.pattern_repeat_cm ?? '',
  swatch_source: fabric.swatch_source || '',
  swatch_crop: fabric.swatch_crop || null,
  color_groups: fabric.color_groups || null,
  color_groups_edited: fabric.color_groups_edited === true,
} : initialForm

const photoList = (image, colours) => JSON.stringify([image || '', ...colours.map((colour) => colour.image).filter(Boolean)])

// Stable keys for colour rows, so typing a colour name doesn't remount its row.
let colorRowCount = 0
const makeColorRow = (values = {}) => {
  colorRowCount += 1
  return { key: `color-${colorRowCount}`, color_name: '', image: '', file: null, swatch_image: '', swatchFile: null, swatchPreview: '', ...values }
}

export default function FabricForm({ fabric = null, onSubmit, onCancel, isLoading = false }) {
  const { t, tf, language } = useSite()
  const [form, setForm] = useState(() => getForm(fabric))
  const [imageFiles, setImageFiles] = useState([])
  const [previewUrls, setPreviewUrls] = useState(() => getForm(fabric).images)
  const [colorVariants, setColorVariants] = useState([])
  const [message, setMessage] = useState('')
  const [messageIsError, setMessageIsError] = useState(false)
  const [saving, setSaving] = useState(false)
  // 3D swatch waiting to be uploaded on save, and its blob: preview.
  const [swatchFile, setSwatchFile] = useState(null)
  const [swatchPreview, setSwatchPreview] = useState('')
  const [swatchNote, setSwatchNote] = useState('')
  const [readingColours, setReadingColours] = useState(false)
  // The photos as last saved: new ones mean the colours must be read again.
  const savedPhotosRef = useRef(photoList(fabric?.image, []))
  // { target: 'main' | colour index, src, mode: 'crop' | 'upload', ownsSrc }
  const [cropper, setCropper] = useState(null)
  const swatchInputRef = useRef(null)
  const uploadTargetRef = useRef('main')
  // Every blob: preview made by this form (photos, colours, swatches), revoked on unmount.
  const blobUrlsRef = useRef(new Set())

  useEffect(() => {
    const urls = blobUrlsRef.current
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  useEffect(() => {
    if (fabric?.id) {
      fetchFabricColors(fabric.id, { raw: true }).then((rows) => {
        savedPhotosRef.current = photoList(fabric.image, rows)
        setColorVariants(rows.map((r) => makeColorRow({ color_name: r.color_name, image: r.image, swatch_image: r.swatch_image || '' })))
      })
    }
  }, [fabric?.id, fabric?.image])

  const makeBlobUrl = (blob) => {
    const url = URL.createObjectURL(blob)
    blobUrlsRef.current.add(url)
    return url
  }

  const releaseBlobUrl = (url) => {
    if (!url?.startsWith('blob:')) return
    URL.revokeObjectURL(url)
    blobUrlsRef.current.delete(url)
  }

  const showMessage = (text, isError = false) => {
    setMessage(text)
    setMessageIsError(isError)
  }

  const handleField = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const titleCase = (value) => value.toUpperCase()

  const handleSpec = (key, value) => setForm((current) => ({
    ...current,
    specs: { ...current.specs, [key]: value },
  }))

  const handleImage = (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    const validationError = files.map(validateFabricImage).find(Boolean)
    if (validationError) {
      showMessage(validationError, true)
      event.target.value = ''
      return
    }
    const newPreviewUrls = files.map(makeBlobUrl)
    showMessage('')
    setImageFiles((current) => [...current, ...files])
    setPreviewUrls((current) => [...current, ...newPreviewUrls])
    event.target.value = ''
  }

  // Saved pictures can be moved to the front, so the clearest one is the
  // fabric's main picture (useful for imported fabrics).
  const makeMainImage = (index) => {
    setPreviewUrls((current) => {
      const picked = current[index]
      if (!picked || picked.startsWith('blob:')) return current
      return [picked, ...current.filter((_, imageIndex) => imageIndex !== index)]
    })
  }

  const removeImage = (index) => {
    const existingCount = previewUrls.length - imageFiles.length
    const fileIndex = index - existingCount
    releaseBlobUrl(previewUrls[index])
    setPreviewUrls((current) => current.filter((_, imageIndex) => imageIndex !== index))
    if (fileIndex >= 0) {
      setImageFiles((current) => current.filter((_, imageIndex) => imageIndex !== fileIndex))
    }
  }

  const addColorVariant = () => {
    setColorVariants((current) => [...current, makeColorRow()])
  }

  const updateColorName = (index, name) => {
    setColorVariants((current) => current.map((c, i) => (i === index ? { ...c, color_name: name } : c)))
  }

  const updateColorImage = (index, file) => {
    const validationError = validateFabricImage(file)
    if (validationError) {
      showMessage(validationError, true)
      return
    }
    releaseBlobUrl(colorVariants[index]?.image)
    const previewUrl = makeBlobUrl(file)
    setColorVariants((current) => current.map((c, i) => (i === index ? { ...c, image: previewUrl, file } : c)))
  }

  const removeColorVariant = (index) => {
    const removed = colorVariants[index]
    releaseBlobUrl(removed?.image)
    releaseBlobUrl(removed?.swatchPreview)
    setColorVariants((current) => current.filter((_, i) => i !== index))
  }

  // ---- Colours for the catalogue filter ----

  // A tick by hand marks the fabric as corrected, so automatic sorting leaves
  // it alone from then on. A colour ticked again gets its saved photo back; one
  // added by hand uses the main photo.
  const toggleColourGroup = (group) => setForm((current) => {
    const next = { ...(current.color_groups || {}) }
    if (group in next) delete next[group]
    else next[group] = fabric?.color_groups?.[group] || ''
    return { ...current, color_groups: next, color_groups_edited: true }
  })

  // Reads the photos shown in the form now; saving stores their final addresses.
  const readColoursAgain = async () => {
    setReadingColours(true)
    const map = await detectColourMap({ image: previewUrls[0], colours: colorVariants.filter((variant) => variant.image) })
    setReadingColours(false)
    if (!map) {
      showMessage(t('filterColoursFailed'), true)
      return
    }
    showMessage('')
    // Never sorted, as far as saving is concerned: it reads the saved photos.
    savedPhotosRef.current = ''
    setForm((current) => ({ ...current, color_groups: map, color_groups_edited: false }))
  }

  // ---- 3D swatch ----

  // Photos the cropper can start from: the fabric's photos and colour photos.
  const cropperPhotos = [
    ...previewUrls.map((url, index) => ({ src: url, label: tf('showPhoto', { n: index + 1 }) })),
    ...colorVariants
      .filter((variant) => variant.image)
      .map((variant, index) => ({ src: variant.image, label: tf('viewColorway', { color: variant.color_name || index + 1 }) })),
  ].filter((photo, index, all) => all.findIndex((other) => other.src === photo.src) === index)

  const applySwatch = (target, { blob, fallback, crop }, source) => {
    const preview = makeBlobUrl(blob)
    if (target === 'main') {
      releaseBlobUrl(swatchPreview)
      setSwatchFile(blob)
      setSwatchPreview(preview)
      setForm((current) => ({ ...current, swatch_source: source, swatch_crop: source === 'crop' ? crop : null }))
    } else {
      releaseBlobUrl(colorVariants[target]?.swatchPreview)
      setColorVariants((current) => current.map((c, i) => (i === target ? { ...c, swatchFile: blob, swatchPreview: preview } : c)))
    }
    setSwatchNote(fallback ? t('swatch3dWebpFallback') : '')
    showMessage('')
  }

  const closeCropper = () => {
    if (cropper?.ownsSrc) releaseBlobUrl(cropper.src)
    setCropper(null)
  }

  const handleCropSave = (result) => {
    applySwatch(cropper.target, result, cropper.mode === 'upload' ? 'upload' : 'crop')
    closeCropper()
  }

  const openSwatchUpload = (target) => {
    uploadTargetRef.current = target
    swatchInputRef.current?.click()
  }

  // A square file is re-encoded straight away; any other shape opens the
  // cropper on that file, without the photo step.
  const handleSwatchUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const target = uploadTargetRef.current
    const validationError = validateFabricImage(file)
    if (validationError) {
      showMessage(validationError, true)
      return
    }
    const url = makeBlobUrl(file)
    try {
      const image = await loadCroppableImage(url)
      const { naturalWidth: width, naturalHeight: height } = image
      if (Math.abs(width - height) > 1) {
        setCropper({ target, src: url, mode: 'upload', ownsSrc: true })
        return
      }
      const side = Math.min(width, height)
      releaseBlobUrl(url)
      if (side < MIN_SWATCH_PX) {
        showMessage(tf('swatch3dTooSmall', { px: side }), true)
        return
      }
      applySwatch(target, await encodeSwatch(image, { sx: 0, sy: 0, side }), 'upload')
    } catch (error) {
      releaseBlobUrl(url)
      showMessage(tf('swatch3dUploadFailed', { message: error.message }), true)
    }
  }

  const removeSwatch = () => {
    releaseBlobUrl(swatchPreview)
    setSwatchFile(null)
    setSwatchPreview('')
    setSwatchNote('')
    setForm((current) => ({ ...current, swatch_image: '', swatch_source: '', swatch_crop: null }))
  }

  const removeColorSwatch = (index) => {
    releaseBlobUrl(colorVariants[index]?.swatchPreview)
    setColorVariants((current) => current.map((c, i) => (i === index ? { ...c, swatch_image: '', swatchFile: null, swatchPreview: '' } : c)))
  }

  // Save stays off until everything is stored, so a second press can't add the
  // fabric twice.
  const handleSubmit = async (event) => {
    event.preventDefault()
    try {
      await saveForm()
    } finally {
      setSaving(false)
    }
  }

  const saveForm = async () => {
    if (!form.categories.length) {
      showMessage(t('chooseCategory'), true)
      return
    }
    if (!fabric && !previewUrls.length) {
      showMessage('Please choose at least one image.', true)
      return
    }

    setSaving(true)
    showMessage('')
    const optimizedImages = await Promise.all(imageFiles.map((imageFile) => optimizeImageFile(imageFile)))
    const imageUploads = await Promise.all(optimizedImages.map((imageFile) => uploadFabricImage(imageFile)))
    const failedUpload = imageUploads.find(({ error }) => error)
    if (failedUpload) {
      console.error('Fabric image upload error:', failedUpload.error)
      showMessage(`Image upload failed: ${failedUpload.error.message}`, true)
      return
    }
    const uploadedUrls = imageUploads.map(({ data }) => data)
    const imageUrls = [...previewUrls.filter((url) => !url.startsWith('blob:')), ...uploadedUrls]

    // The 3D swatch uploads after the photos, before the fabric is saved.
    let swatchImage = form.swatch_image
    if (swatchFile) {
      const swatchUpload = await uploadSwatchImage(swatchFile, { fabricId: fabric?.id || form.name })
      if (swatchUpload.error) {
        console.error('Swatch upload error:', swatchUpload.error)
        showMessage(tf('swatch3dUploadFailed', { message: swatchUpload.error.message }), true)
        return
      }
      swatchImage = swatchUpload.data
    }
    // A crop taken from a photo picked in this session points at its blob:
    // preview; record the uploaded photo's address instead.
    const newPhotoPreviews = previewUrls.filter((url) => url.startsWith('blob:'))
    const cropSource = form.swatch_crop?.source || ''
    const savedCropSource = cropSource.startsWith('blob:') ? (uploadedUrls[newPhotoPreviews.indexOf(cropSource)] || '') : cropSource
    const swatchCrop = swatchImage && form.swatch_source === 'crop' && form.swatch_crop ? { ...form.swatch_crop, source: savedCropSource } : null
    const repeatValue = String(form.pattern_repeat_cm ?? '').trim()

    // Colours are read again after saving when photos changed. A corrected
    // fabric keeps its ticks; one whose photo was removed shows the main photo.
    const colourPhotos = new Set(colorVariants.map((variant) => variant.image))
    const readColours = !form.color_groups_edited
      && (!form.color_groups || savedPhotosRef.current !== photoList(previewUrls[0], colorVariants))
    const correctedColours = Object.fromEntries(
      Object.entries(form.color_groups || {}).map(([group, image]) => [group, colourPhotos.has(image) && !image.startsWith('blob:') ? image : '']),
    )

    const payload = {
      ...form,
      color_groups: readColours ? null : (form.color_groups_edited ? correctedColours : form.color_groups),
      image: imageUrls[0] || '',
      images: imageUrls,
      ...(fabric?.id ? { id: fabric.id } : {}),
      specs: Object.fromEntries(
        Object.entries(form.specs || {})
          .filter(([, value]) => String(value ?? '').trim())
          .map(([key, value]) => [key, String(value).trim()]),
      ),
      swatch_image: swatchImage,
      swatch_source: swatchImage ? form.swatch_source : '',
      swatch_crop: swatchCrop,
      pattern_repeat_cm: repeatValue === '' ? null : Number(repeatValue),
    }

    let result
    if (fabric) {
      result = await updateFabric(fabric.id, payload)
    } else {
      result = await createFabric(payload)
    }

    if (result.error) {
      console.error('Fabric save error:', result.error)
      showMessage(`Save failed: ${result.error.message}`, true)
      return
    }

    const savedId = result.data?.id || fabric?.id
    let savedColours = []
    if (savedId && colorVariants.length) {
      const colorUploads = await Promise.all(colorVariants.map(async (variant) => (
        variant.file ? uploadFabricImage(await optimizeImageFile(variant.file, { maxDimension: 1400, quality: 0.82 })) : Promise.resolve({ data: variant.image, error: null })
      )))
      const failedColorUpload = colorUploads.find(({ error }) => error)
      if (failedColorUpload) {
        showMessage(`Color image upload failed: ${failedColorUpload.error.message}`, true)
        return
      }
      // Colour swatches upload next to the colour images.
      const colorSwatchUploads = await Promise.all(colorVariants.map((variant, index) => (
        variant.swatchFile
          ? uploadSwatchImage(variant.swatchFile, { fabricId: savedId, colorIndex: index })
          : Promise.resolve({ data: variant.swatch_image || '', error: null })
      )))
      const failedSwatchUpload = colorSwatchUploads.find(({ error }) => error)
      if (failedSwatchUpload) {
        console.error('Colour swatch upload error:', failedSwatchUpload.error)
        showMessage(tf('swatch3dUploadFailed', { message: failedSwatchUpload.error.message }), true)
        return
      }
      const uploadedColors = colorVariants.map((variant, index) => ({
        color_name: variant.color_name?.trim() || `Color ${index + 1}`,
        image: colorUploads[index].data,
        swatch_image: colorSwatchUploads[index].data,
      }))
      const { error: colorError } = await saveFabricColors(savedId, uploadedColors)
      if (colorError) {
        console.error('Color save error:', colorError)
        showMessage(`Fabric saved, but colors failed to save: ${colorError.message}`, true)
        return
      }
      savedColours = uploadedColors
    }

    // If this fails the fabric stays "not sorted yet", and "Sort by colour" in
    // the list picks it up.
    if (savedId && readColours && colourFilterReady()) {
      const map = await detectColourMap({ image: payload.image, colours: savedColours })
      const { error: groupsError } = map ? await saveColourGroups(savedId, map) : { error: new Error('A photo could not be read.') }
      if (groupsError) console.error('Colour sorting error:', groupsError)
    }

    setForm(initialForm)
    setImageFiles([])
    setPreviewUrls([])
    setColorVariants([])
    setSwatchFile(null)
    setSwatchPreview('')
    setSwatchNote('')
    showMessage(fabric ? 'Fabric updated successfully.' : 'Fabric added successfully.')

    if (onSubmit) {
      setTimeout(() => onSubmit(result.data), 1000)
    }
  }

  const inputClass = 'w-full min-h-[44px] border border-cream-dark bg-white px-4 py-3 text-sm text-charcoal focus:outline-none focus:border-forest'
  const labelClass = 'block text-[10px] tracking-[0.2em] uppercase text-charcoal-light mb-2'
  const outlineButton = 'min-h-[44px] border border-forest text-forest px-4 py-2 text-xs uppercase tracking-[0.15em] hover:bg-forest hover:text-white transition-colors disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-forest'
  const swatchDisplay = swatchPreview || form.swatch_image
  const repeatDefault = defaultRepeatCm(form.categories[0])

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-cream border border-cream-dark p-5 md:p-8">
      {fabric?.published === false && (
        <p className="md:col-span-2 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">{t('draftFormNote')}</p>
      )}
      <div className="md:col-span-2">
        <label htmlFor="fabric-name" className={labelClass}>{t('fabricName')} *</label>
        <input id="fabric-name" required value={form.name} onChange={(event) => handleField('name', titleCase(event.target.value))} className={inputClass} />
      </div>

      <div>
        <label htmlFor="fabric-collection" className={labelClass}>{t('collection')}</label>
        <input id="fabric-collection" required value={form.collection} onChange={(event) => handleField('collection', titleCase(event.target.value))} className={inputClass} />
      </div>
      <div>
        <label htmlFor="fabric-reference" className={labelClass}>{t('reference')} / SKU</label>
        <input id="fabric-reference" value={form.reference} onChange={(event) => handleField('reference', event.target.value)} className={inputClass} />
      </div>
      <div className="md:col-span-2">
        <CategoryPicker value={form.categories} onChange={(value) => handleField('categories', value)} required />
      </div>

      <div className="md:col-span-2">
        <label htmlFor="fabric-images" className={labelClass}>{t('formImages')} {!fabric && '*'}</label>
        <input id="fabric-images" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" onChange={handleImage} className={`${inputClass} file:mr-4 file:border-0 file:bg-forest file:px-4 file:py-2 file:text-white`} />
        {previewUrls.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {previewUrls.map((url, index) => (
              <div key={`${url}-${index}`} className={`relative border ${index === 0 ? 'border-forest' : 'border-transparent'}`}>
                <img src={url} alt={`${t('formImages')} ${index + 1}`} className="h-32 w-full object-cover" />
                {index === 0 && <span className="absolute start-2 bottom-2 bg-forest px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-white">{t('mainImage')}</span>}
                {index > 0 && !url.startsWith('blob:') && (
                  <button type="button" onClick={() => makeMainImage(index)} className="absolute start-2 bottom-2 bg-white/90 px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-forest">{t('makeMainImage')}</button>
                )}
                <button type="button" onClick={() => removeImage(index)} className="absolute end-2 top-2 bg-charcoal/80 px-2 py-1 text-xs text-white">{t('remove')}</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3D preview: one flat square swatch, plus the width it covers. */}
      <fieldset className="md:col-span-2 border border-cream-dark p-4">
        <legend className="px-2 text-[10px] tracking-[0.2em] uppercase text-charcoal-light">{t('swatch3dTitle')}</legend>
        <p className="mb-4 text-sm text-charcoal-light">{t('swatch3dHelp')}</p>
        <div className="flex flex-wrap items-start gap-5">
          <div className="swatch3d-thumb">
            {swatchDisplay
              ? <img src={swatchDisplay} alt={t('swatch3dTitle')} />
              : <span>{t('swatch3dEmpty')}</span>}
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => setCropper({ target: 'main', src: '', mode: 'crop' })} disabled={!cropperPhotos.length} className={outlineButton}>
              {t('swatch3dCreate')}
            </button>
            <button type="button" onClick={() => openSwatchUpload('main')} className={outlineButton}>
              {t('swatch3dUpload')}
            </button>
            {swatchDisplay && (
              <button type="button" onClick={removeSwatch} className="min-h-[44px] px-4 py-2 text-xs uppercase tracking-[0.15em] text-charcoal underline underline-offset-4 hover:text-forest">
                {t('swatch3dRemove')}
              </button>
            )}
          </div>
          <div className="min-w-[220px] flex-1">
            <label htmlFor="fabric-pattern-repeat" className={labelClass}>{t('patternRepeat')}</label>
            <input
              id="fabric-pattern-repeat"
              type="number"
              inputMode="decimal"
              min="1"
              max="500"
              step="0.5"
              placeholder={String(repeatDefault)}
              value={form.pattern_repeat_cm}
              onChange={(event) => handleField('pattern_repeat_cm', event.target.value)}
              aria-describedby="fabric-pattern-repeat-help"
              className={inputClass}
            />
            <p id="fabric-pattern-repeat-help" className="mt-2 text-xs text-charcoal-light">{tf('patternRepeatHelp', { default: repeatDefault })}</p>
          </div>
        </div>
        {swatchNote && <p className="mt-3 text-sm text-charcoal-light" role="status">{swatchNote}</p>}
        <input ref={swatchInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={handleSwatchUpload} hidden />
      </fieldset>

      {/* The four usual specs, plus any others a fabric already has (imports add Repeat, Match, Use). */}
      {[...new Set([...DEFAULT_SPECS, ...Object.keys(form.specs || {})])].map((key) => (
        <div key={key}>
          <label htmlFor={`fabric-spec-${key}`} className={labelClass}>{getSpecTranslationKey(key) ? t(getSpecTranslationKey(key)) : key}</label>
          <input id={`fabric-spec-${key}`} value={form.specs[key] || ''} onChange={(event) => handleSpec(key, event.target.value)} className={inputClass} />
        </div>
      ))}

      <div className="md:col-span-2">
        <label htmlFor="fabric-description" className={labelClass}>{t('description')}</label>
        <textarea id="fabric-description" rows={4} value={form.description} onChange={(event) => handleField('description', event.target.value)} className={`${inputClass} resize-none`} />
      </div>

      <label className="md:col-span-2 flex min-h-[44px] items-center gap-3 text-sm text-charcoal">
        <input type="checkbox" checked={form.featured} onChange={(event) => handleField('featured', event.target.checked)} className="h-4 w-4 accent-forest" />
        <span>{t('featured')}</span>
      </label>

      <div className="md:col-span-2">
        <p className={labelClass}>{t('colorVariants')}</p>
        <div className="space-y-3">
          {colorVariants.map((variant, index) => {
            const colourSwatch = variant.swatchPreview || variant.swatch_image
            const colourLabel = variant.color_name || String(index + 1)
            return (
              <div key={variant.key} className="border border-cream-dark p-3">
                <div className="flex items-center gap-3">
                  {variant.image && <img src={variant.image} alt={variant.color_name || 'color variant'} className="h-14 w-14 object-cover shrink-0" />}
                  <input
                    placeholder={t('colorNamePlaceholder')}
                    aria-label={t('colorNamePlaceholder')}
                    value={variant.color_name}
                    onChange={(event) => updateColorName(index, event.target.value)}
                    className={inputClass}
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(event) => event.target.files[0] && updateColorImage(index, event.target.files[0])}
                    className="text-xs"
                  />
                  <button type="button" onClick={() => removeColorVariant(index)} aria-label={`${t('remove')} ${variant.color_name || ''}`} className="shrink-0 bg-charcoal/80 px-3 py-2 text-xs text-white">{t('remove')}</button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-charcoal-light">
                  <button
                    type="button"
                    onClick={() => setCropper({ target: index, src: variant.image || '', mode: 'crop' })}
                    disabled={!variant.image && !cropperPhotos.length}
                    className={outlineButton}
                  >
                    {t('swatch3dColourButton')}
                  </button>
                  {colourSwatch ? (
                    <span className="inline-flex items-center gap-1">
                      <img src={colourSwatch} alt={t('swatch3dColourButton')} className="h-12 w-12 object-cover" />
                      <button
                        type="button"
                        onClick={() => removeColorSwatch(index)}
                        aria-label={tf('swatch3dRemoveColour', { color: colourLabel })}
                        title={tf('swatch3dRemoveColour', { color: colourLabel })}
                        className="inline-flex h-11 w-11 items-center justify-center text-lg text-charcoal hover:text-forest"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </span>
                  ) : (
                    <span>{t(variant.image ? 'swatch3dUsesPhoto' : 'swatch3dUsesMain')}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <button type="button" onClick={addColorVariant} className="mt-3 border border-forest text-forest px-4 py-2 text-xs uppercase tracking-[0.15em] hover:bg-forest hover:text-white transition-colors">
          + {t('addColor')}
        </button>
      </div>

      {colourFilterReady() && (
        <fieldset className="md:col-span-2 border border-cream-dark p-4">
          <legend className="px-2 text-[10px] tracking-[0.2em] uppercase text-charcoal-light">{t('filterColours')}</legend>
          <p className="mb-4 text-sm text-charcoal-light">{t(form.color_groups_edited ? 'filterColoursEdited' : form.color_groups ? 'filterColoursHelp' : 'filterColoursPending')}</p>
          <div className="flex flex-wrap gap-2">
            {COLOUR_ORDER.map((group) => {
              const isOn = group in (form.color_groups || {})
              return (
                <button
                  key={group}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() => toggleColourGroup(group)}
                  className={`inline-flex min-h-[44px] items-center gap-2 border px-3 text-sm ${isOn ? 'border-forest bg-white text-charcoal' : 'border-cream-dark text-charcoal-light'}`}
                >
                  <span aria-hidden="true" className="h-4 w-4 rounded-full border border-charcoal/20" style={{ backgroundColor: COLOUR_DOTS[group] }} />
                  {colourLabel(group, language)}
                  {isOn && <span aria-hidden="true">✓</span>}
                </button>
              )
            })}
          </div>
          <button type="button" onClick={readColoursAgain} disabled={readingColours || !previewUrls.length} className={`${outlineButton} mt-4`}>
            {readingColours ? t('filterColoursReading') : t('filterColoursRead')}
          </button>
        </fieldset>
      )}

      {/* Save stays in reach on long forms. */}
      <div className="md:col-span-2 md:sticky md:bottom-0 z-10 -mx-5 md:-mx-8 -mb-5 md:-mb-8 flex items-center justify-between gap-4 flex-wrap border-t border-cream-dark bg-cream px-5 md:px-8 py-4">
        <div className="flex gap-4 flex-wrap">
          <button type="submit" disabled={saving || isLoading} className="min-h-[44px] px-8 py-3 bg-forest text-white text-[11px] tracking-[0.2em] uppercase hover:bg-forest-light transition-colors disabled:opacity-60">
            {saving ? t('savingFabric') : (fabric ? t('updateFabric') : t('addFabric'))}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-8 py-3 bg-charcoal-light/20 text-charcoal text-[11px] tracking-[0.2em] uppercase hover:bg-charcoal-light/30 transition-colors"
            >
              {t('cancel')}
            </button>
          )}
        </div>
        {message && <p className={`text-sm ${messageIsError || /failed|choose|please/i.test(message) ? 'text-red-600' : 'text-green-600'}`} role={messageIsError ? 'alert' : 'status'}>{message}</p>}
      </div>

      {cropper && (
        <SwatchCropper
          photos={cropper.mode === 'upload' ? [] : cropperPhotos}
          initialSrc={cropper.src}
          onSave={handleCropSave}
          onCancel={closeCropper}
          onRequestUpload={() => {
            const target = cropper.target
            closeCropper()
            openSwatchUpload(target)
          }}
        />
      )}
    </form>
  )
}
