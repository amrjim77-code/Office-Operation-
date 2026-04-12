/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'], // Sleek modern system fonts 
      }
    },
  },
  plugins: [
    require("tailwindcss-animate") // Plugin for fluid micro-animations on Mount
  ],
}
