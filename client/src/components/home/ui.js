// Shared layout and type tokens for the home and contact pages (task spec "Shared specs").
// Colours come from the CSS variables in src/index.css, so both themes follow.

export const CONTAINER = 'mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12'
export const SECTION_Y = 'py-16 lg:py-24'

// .eyebrow sets 13px and tracking with !important, hence the ! overrides.
// Arabic has no capitals and must not be letter-spaced.
export const EYEBROW = 'eyebrow !text-[12px] uppercase rtl:normal-case rtl:!tracking-normal'

export const H2 = 'font-serif text-3xl font-light leading-tight text-balance text-[var(--text-primary)] lg:text-5xl'
export const H3 = 'font-serif text-xl text-[var(--text-primary)] lg:text-[22px]'
export const BODY = 'text-[15px] leading-7 text-[var(--text-secondary)] lg:text-base'

export const PILL = [
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-7 text-center',
  'text-[13px] font-medium uppercase tracking-[0.14em] rtl:normal-case rtl:tracking-normal',
  'transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50',
].join(' ')
export const PRIMARY_PILL = `${PILL} primary-cta`
// .secondary-cta sets a faint border with !important; controls need 3:1, so use --border-strong.
export const SECONDARY_PILL = `${PILL} secondary-cta border !border-[var(--border-strong)]`

export const TEXT_LINK = 'group inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--green-text)] underline-offset-4 hover:underline'

// For phone numbers, email addresses, house names and fabric codes inside Arabic text.
export const ISOLATE = { unicodeBidi: 'isolate' }
