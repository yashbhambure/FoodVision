/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        midnight: {
          950: '#080B14',
          900: '#0C1120',
          850: '#11182A',
          800: '#161F34',
          750: '#1C2742',
        },
        brand: {
          indigo: '#8173FF',
          'indigo-light': '#6254DE',
          cyan: '#45D9E8',
          'cyan-light': '#089EB0',
          lavender: '#A497FC',
        },
        surface: {
          base: 'var(--bg-base)',
          secondary: 'var(--bg-secondary)',
          card: 'var(--bg-surface)',
          elevated: 'var(--bg-surface-elevated)',
        },
        primary: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        muted: 'var(--text-muted)',
        subtle: 'var(--border-subtle)',
        strong: 'var(--border-strong)',
        content: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },
        border: {
          subtle: 'var(--border-subtle)',
          strong: 'var(--border-strong)',
        }
      },
      fontFamily: {
        sans: ['"Google Sans Flex"', '"Google Sans"', '"Product Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"SFMono-Regular"', 'Consolas', 'Menlo', 'monospace'],
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        accent: 'var(--shadow-accent)',
      }
    },
  },
  plugins: [],
}
