/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        coffee: {
          50: '#f7f3ee',
          100: '#ebe0d4',
          200: '#d8c3aa',
          300: '#c2a079',
          400: '#a87f4f',
          500: '#8a6234',
          600: '#6f4e37', // primary coffee brown
          700: '#573d2c',
          800: '#412e22',
          900: '#2c1f17',
        },
        cream: {
          50: '#fffdf8',
          100: '#fdf6e9',
          200: '#f5ead2',
        },
        leaf: {
          400: '#5a9367',
          500: '#3f7a4e',
          600: '#2f5d3c',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
