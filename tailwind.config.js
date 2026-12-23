/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Digital Munshi brand: deep teal + amber on off-white
        primary: {
          50: '#eef7f4',
          100: '#d7ece5',
          200: '#b2d9cd',
          300: '#84bfae',
          400: '#529f8b',
          500: '#34826e',
          600: '#0f766e',
          700: '#0b5f57',
          800: '#0a4a44',
          900: '#08332f',
        },
        accent: {
          50: '#fef9ec',
          100: '#fdf0d3',
          200: '#fbe0a5',
          300: '#f8c96d',
          400: '#f5ae32',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
        },
        cream: '#faf6ee',
        ink: '#14201d',
        muted: '#5f6f6a',
      },
    },
  },
  plugins: [],
};
