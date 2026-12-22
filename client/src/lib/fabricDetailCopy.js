// Words used only on the fabric page. Kept here so the page can change
// without touching the shared dictionary in SiteContext.
const COPY = {
  en: {
    breadcrumb: 'Breadcrumb',
    collections: 'Collections',
    designSteps: 'Other designs in this collection',
    previousDesign: 'Previous design: {name}',
    nextDesign: 'Next design: {name}',
    noPreviousDesign: 'No previous design',
    noNextDesign: 'No next design',
    allColours: 'All available colours',
    allViews: 'All available views',
    showColour: 'Show {color}',
    showView: 'Show {name}, view {n}',
    bookColour: 'Book a session to see {color}',
    bookFabric: 'Book a session to see {name}',
    specifications: 'Specifications',
    otherDesigns: 'Other designs in this collection',
    collectionNamed: 'Collection {name}',
    galleryHelp: 'Large view of {name}. Use the arrow keys to see the other colours.',
  },
  ar: {
    breadcrumb: 'مسار التنقل',
    collections: 'المجموعات',
    designSteps: 'تصاميم أخرى في هذه المجموعة',
    previousDesign: 'التصميم السابق: {name}',
    nextDesign: 'التصميم التالي: {name}',
    noPreviousDesign: 'لا يوجد تصميم سابق',
    noNextDesign: 'لا يوجد تصميم تالٍ',
    allColours: 'كل الألوان المتوفرة',
    allViews: 'كل الصور المتوفرة',
    showColour: 'عرض {color}',
    showView: 'عرض {name}، الصورة {n}',
    bookColour: 'احجز جلسة لرؤية اللون {color}',
    bookFabric: 'احجز جلسة لرؤية {name}',
    specifications: 'المواصفات',
    otherDesigns: 'تصاميم أخرى في هذه المجموعة',
    collectionNamed: 'مجموعة {name}',
    galleryHelp: 'عرض كبير لـ {name}. استخدم مفاتيح الأسهم لرؤية الألوان الأخرى.',
  },
}

export function fabricDetailCopy(language = 'en') {
  const words = COPY[language] || COPY.en
  const d = (key) => words[key] ?? COPY.en[key] ?? key
  const df = (key, values = {}) => Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    d(key),
  )
  return { d, df }
}
