/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#F7F5F0",
        charcoal: "#1D1C1A",
        terracotta: "#B84A27",
        terracottaDark: "#A84424",
        warmBorder: "#E6E0D6",
        basil: "#3F6B45",
      },
      fontFamily: {
        serif: ['"Playfair Display"', "Georgia", "serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
