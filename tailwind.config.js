/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#050505',
        card: '#111111',
        rose: '#C69F89',
        'rose-hi': '#E2C2AE',
        silver: '#B8B8B8',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Montserrat', 'Inter', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { wide2: '0.2em' },
    },
  },
  plugins: [],
}
