// Words used only on the collections page. Kept here so the page can change
// without touching the shared dictionary in SiteContext.
const COPY = {
  en: {
    filter: 'Filter',
    colour: 'Colour',
    allCollections: 'All collections',
    allDesigns: 'All designs',
    viewSwitch: 'Show',
    collectionLabel: 'Collection',
    more: 'More',
    less: 'Less',
    viewResults: 'View results ({n})',
    perRow: 'Items per row',
    perRowOption: '{n} per row',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    pageN: 'Page {n}',
    pagination: 'Pages',
    searchPlaceholder: 'Collection, fabric, ref.',
    openCollection: 'See the {name} collection',
    noCollectionsMatch: 'No collections match these filters.',
  },
  ar: {
    filter: 'تصفية',
    colour: 'اللون',
    allCollections: 'كل المجموعات',
    allDesigns: 'كل التصاميم',
    viewSwitch: 'عرض',
    collectionLabel: 'مجموعة',
    more: 'المزيد',
    less: 'أقل',
    viewResults: 'عرض النتائج ({n})',
    perRow: 'عدد العناصر في الصف',
    perRowOption: '{n} في الصف',
    previousPage: 'الصفحة السابقة',
    nextPage: 'الصفحة التالية',
    pageN: 'الصفحة {n}',
    pagination: 'الصفحات',
    searchPlaceholder: 'مجموعة، قماش، رقم مرجعي',
    openCollection: 'عرض مجموعة {name}',
    noCollectionsMatch: 'لا توجد مجموعات تطابق هذه الفلاتر.',
  },
}

export function collectionsCopy(language = 'en') {
  const words = COPY[language] || COPY.en
  const c = (key) => words[key] ?? COPY.en[key] ?? key
  const cf = (key, values = {}) => Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    c(key),
  )
  return { c, cf }
}
