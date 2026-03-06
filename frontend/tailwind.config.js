/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}", // السطر ده هو اللي بيخليه يشوف الـ CSS في ملفاتك
  ],
  theme: {
    extend: {
      colors: {
        patria: {
          cream: '#FAF9F6',
          brown: '#3E2723',
          green: '#556B2F',
        }
      }
    },
  },
  plugins: [],
}