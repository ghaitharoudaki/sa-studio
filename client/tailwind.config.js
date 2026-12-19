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
        // Fraunces has no Arabic letters, so Arabic headings fall through to El Messiri.
        serif: ['"Fraunces"', '"El Messiri"', 'Georgia', 'serif'],
        sans: ['Tajawal', 'Jost', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}