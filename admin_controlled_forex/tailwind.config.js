/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#080c14",
        card: "#0d1220",
        border: "#1e2d45",
        text: "#e8edf5",
        muted: "#6b7fa3",
        accentGreen: "#00d68f",
      },
      borderRadius: {
        'xl': '1rem',
      }
    },
  },
  plugins: [],
}
