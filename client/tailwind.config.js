/** @type {import('tailwindcss').Config} */
import { legacyKeyframes, legacyAnimations } from "./src/utils/cssUtilities.js";

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  corePlugins: {
    // Preserve the existing browser baseline while the migrated utilities style the UI.
    preflight: false,
  },
  theme: {
    extend: {
      fontFamily: {
        sans: ["Plus Jakarta Sans", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        primary: {
          DEFAULT: "#0284c7",
          hover: "#0369a1",
          light: "#f0f9ff",
        },
        teal: {
          DEFAULT: "#0d9488",
          hover: "#0f766e",
          light: "#f0fdfa",
        },
      },
      keyframes: {
        ...legacyKeyframes,
        "vital-breathing": {
          "0%, 100%": { transform: "scale(0.9)", opacity: "0.5" },
          "20%": { transform: "scale(1.15)", opacity: "0.9", borderColor: "rgba(14, 165, 233, 0.7)" },
          "40%": { transform: "scale(1)", opacity: "0.65" },
          "60%": { transform: "scale(1.22)", opacity: "0.95", borderColor: "rgba(2, 132, 199, 0.8)" },
          "80%": { transform: "scale(0.95)", opacity: "0.6" },
        },
      },
      animation: {
        ...legacyAnimations,
        "vital-breathing": "vital-breathing 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
}



