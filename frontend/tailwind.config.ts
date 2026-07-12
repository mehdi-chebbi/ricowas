/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"DM Serif Display"', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        brand: {
          50: '#ebf5ff',
          100: '#d6e8ff',
          200: '#add6ff',
          300: '#70b8ff',
          400: '#3391ff',
          500: '#1a56db',
          600: '#1e429f',
          700: '#1a3478',
          800: '#192a57',
          900: '#121d3d',
        },
        teal: {
          50: '#e0f2fe',
          100: '#b9e6fd',
          200: '#7cd4fc',
          300: '#36bffa',
          400: '#0ca5eb',
          500: '#0891b2',
          600: '#0e7490',
          700: '#115e77',
          800: '#134d63',
          900: '#14404f',
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};