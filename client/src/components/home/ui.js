// Shared layout and type tokens for the home and contact pages (task spec "Shared specs").
// Colours come from the CSS variables in src/index.css, so both themes follow.

export const CONTAINER = 'mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12'
export const SECTION_Y = 'py-16 lg:py-24'

// .eyebrow sets 13px and tracking with !important, hence the ! overrides.
// Arabic has no capitals and must not be letter-spaced.
export const EYEBROW = 'eyebrow !text-[12px] uppercase rtl:normal-case rtl:!tracking-normal'

export const H2 = 'font-serif text-[1.375rem] font-light leading-tight text-balance text-[var(--text-primary)] md:text-3xl md:leading-tight lg:text-5xl lg:leading-[1.15]'
export const H3 = 'font-serif text-lg text-[var(--text-primary)] md:text-xl lg:text-[22px]'
export const BODY = 'text-[15px] leading-6 text-[var(--text-secondary)] md:leading-7 lg:text-base'

export const PILL = [
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-center md:min-h-[48px] md:px-7',
  'text-[12px] md:text-[13px] font-medium uppercase tracking-[0.14em] rtl:normal-case rtl:tracking-normal',
  'transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50',
].join(' ')
export const PRIMARY_PILL = `${PILL} primary-cta`
// .secondary-cta sets a faint border with !important; controls need 3:1, so use --border-strong.
export const SECONDARY_PILL = `${PILL} secondary-cta border !border-[var(--border-strong)]`

export const TEXT_LINK = 'group inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--green-text)] underline-offset-4 hover:underline'

// For phone numbers, email addresses, house names and fabric codes inside Arabic text.
export const ISOLATE = { unicodeBidi: 'isolate' }

// Arte-style home blocks (task.md Part 1): calm sections, centred text columns.
export const BLOCK_Y = 'py-12 md:py-16 lg:py-28'
export const BLOCK_TEXT = 'mx-auto max-w-[680px] text-center'
export const BLOCK_H2 = 'mt-2 font-serif text-[1.375rem] font-light leading-tight text-balance md:mt-3 md:text-2xl md:leading-tight lg:leading-[1.2] text-[var(--text-primary)] lg:text-[34px]'
export const BLOCK_BODY = 'mt-4 text-[15px] leading-6 text-[var(--text-secondary)] md:mt-5 md:text-base md:leading-8 lg:text-[17px]'
export const UNDERLINE_LINK = 'mt-4 inline-flex min-h-[44px] items-center gap-2 text-[15px] md:mt-6 text-[var(--text-primary)] underline decoration-1 underline-offset-4 transition-[text-decoration-thickness] hover:decoration-2'
// A card inside SwipeRail: like Arte's phone row, two cards show and the third peeks in.
export const RAIL_CARD = 'w-[44%] shrink-0 snap-start lg:w-auto'
