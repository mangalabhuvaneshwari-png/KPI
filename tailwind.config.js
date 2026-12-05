/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eff4fa',
          100: '#dce6f2',
          200: '#b8cde5',
          300: '#8fb1d4',
          400: '#4a7ab0',
          500: '#254e7a',
          600: '#1e3a5f',
          700: '#172e4c',
          800: '#10223a',
          900: '#0a1628',
        },
      },
    },
  },
  plugins: [],
};
