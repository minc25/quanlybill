/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#2563EB",
        secondary: "#F59E0B",
        success: "#10B981",
        danger: "#EF4444",
        background: "#F3F4F6",
        surface: "#FFFFFF",
        text: "#1F2937",
      },
    },
  },
  plugins: [],
}