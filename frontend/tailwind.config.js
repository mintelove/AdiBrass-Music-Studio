/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#060608',
        studio: {
          black: '#08080b',
          charcoal: '#121116',
          surface: '#19171e',
          elevated: '#221f28',
          border: 'rgba(255, 255, 255, 0.08)',
        },
        brand: {
          red: '#dc2626',
          crimson: '#e11d48',
          magenta: '#ec4899',
          glow: 'rgba(225, 29, 72, 0.42)',
        },
        emerald: {
          neon: '#19ff8c',
          glow: '#10b981',
        },
      },
      opacity: {
        12: '0.12',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Ethiopic"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', '"Noto Sans Ethiopic"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        emerald: '0 0 28px rgba(225, 29, 72, 0.22)',
        crimson: '0 0 32px rgba(225, 29, 72, 0.34)',
        'emerald-strong': '0 0 42px rgba(236, 72, 153, 0.38)',
        glass: '0 18px 48px rgba(0, 0, 0, 0.62)',
      },
      backgroundImage: {
        'studio-radial':
          'radial-gradient(ellipse 65% 50% at 50% -10%, rgba(225, 29, 72, 0.20), rgba(236, 72, 153, 0.06) 45%, transparent 72%)',
      },
    },
  },
  plugins: [],
};
