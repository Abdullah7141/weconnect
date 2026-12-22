import type { Config } from 'tailwindcss'
export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--primary)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        surface: 'var(--surface)',
      },
      fontFamily: { display: ['Plus Jakarta Sans Variable', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config
