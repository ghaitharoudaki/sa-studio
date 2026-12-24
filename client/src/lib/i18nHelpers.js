export const getCategoryTranslationKey = (category = '') => {
  const normalized = String(category).trim().toLowerCase()
  const keys = {
    all: 'allCategories',
    upholstery: 'upholstery',
    curtains: 'curtains',
    curtain: 'curtains',
    wallpaper: 'wallpaper',
    borders: 'borders',
    'outdoor upholstery': 'outdoorUpholstery',
    fabric: 'fabric',
  }
  return keys[normalized] || null
}

export const getSpecTranslationKey = (spec = '') => {
  const normalized = String(spec).trim().toLowerCase()
  const keys = {
    width: 'width',
    height: 'height',
    weight: 'weight',
    material: 'material',
    composition: 'composition',
    use: 'use',
    usage: 'usage',
    match: 'match',
    repeat: 'repeat',
  }
  return keys[normalized] || null
}

// Count + noun with the right plural form. Arabic needs six forms: 11 and up
// takes the singular ("312 نتيجة"), 3 to 10 the plural ("5 نتائج").
// forms: { one, two, few, many, other, zero } — any missing form falls back to other.
export const formatCount = (count, forms, language = 'en') => {
  const n = Number(count) || 0
  const locale = language === 'ar' ? 'ar' : 'en'
  let category = new Intl.PluralRules(locale).select(n)
  if (n === 0 && forms.zero) category = 'zero'
  const template = forms[category] || forms.other
  return template.replace('{n}', n.toLocaleString(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US'))
}

// Fills {name}-style placeholders in a translated string.
export const fill = (template = '', values = {}) => String(template)
  .replace(/\{(\w+)\}/g, (match, key) => (values[key] ?? match))
