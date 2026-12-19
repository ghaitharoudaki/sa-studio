// Copy the client will edit later. Every key points to a string in both
// translations.en and translations.ar (src/context/SiteContext.jsx).

// "How ordering works" on the home page: three steps, in order.
export const ORDER_STEPS = [
  { titleKey: 'orderStepBrowseTitle', bodyKey: 'orderStepBrowseBody' },
  { titleKey: 'orderStepQuoteTitle', bodyKey: 'orderStepQuoteBody' },
  { titleKey: 'orderStepDeliveryTitle', bodyKey: 'orderStepDeliveryBody' },
]

// "For designers and architects": up to three points. Remove any that are not true.
export const DESIGNER_POINTS = [
  { titleKey: 'designerCuttingsTitle', bodyKey: 'designerCuttingsBody' },
  { titleKey: 'designerProjectsTitle', bodyKey: 'designerProjectsBody' },
  { titleKey: 'designerSourcingTitle', bodyKey: 'designerSourcingBody' },
]

// Contact page FAQ. Empty means the block is not shown.
// To turn it on, add items like { questionKey: 'faqDeliveryQ', answerKey: 'faqDeliveryA' }
// and add both keys to both languages.
export const CONTACT_FAQ = []
