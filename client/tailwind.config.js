/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: 'var(--bg-elevated)',
          dark: 'var(--surface-muted)',
        },
        charcoal: {
          DEFAULT: 'var(--text-primary)',
          mid: 'var(--text-secondary)',
          light: 'var(--text-secondary)',
        },
        forest: {
          DEFAULT: 'var(--green)',
          light: 'var(--green)',
          pale: 'var(--accent-soft)',
        },
        burgundy: {
          DEFAULT: 'var(--burgundy)',
          light: 'var(--burgundy)',
          pale: 'var(--bg-accent-block)',
        },
      },
      fontFamily: {
        // One sans everywhere, like Arte. Arabic letters fall through to Tajawal.
        // `serif` is kept as an alias so existing font-serif headings follow it.
        serif: ['"Kumbh Sans"', 'Tajawal', 'system-ui', 'sans-serif'],
        sans: ['"Kumbh Sans"', 'Tajawal', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}