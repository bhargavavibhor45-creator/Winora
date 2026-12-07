/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Brand scale (indigo-leaning with a touch more saturation).
        brand: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
          900: "#312e81",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)",
        "card-hover": "0 10px 30px -12px rgb(79 70 229 / 0.25)",
        glow: "0 0 0 1px rgb(99 102 241 / 0.3), 0 8px 24px -8px rgb(99 102 241 / 0.4)",
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #d946ef 100%)",
        "brand-gradient-soft": "linear-gradient(135deg, #eef2ff 0%, #faf5ff 100%)",
        "mesh":
          "radial-gradient(at 20% 15%, rgb(199 210 254 / 0.5) 0px, transparent 50%), radial-gradient(at 85% 10%, rgb(233 213 255 / 0.5) 0px, transparent 50%), radial-gradient(at 70% 80%, rgb(207 250 254 / 0.4) 0px, transparent 50%)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in-fast": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "pulse-dot": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
        "grow-x": {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out both",
        "fade-in-fast": "fade-in-fast 0.25s ease-out both",
        shimmer: "shimmer 1.5s infinite",
        "pulse-dot": "pulse-dot 1.4s ease-in-out infinite",
        "grow-x": "grow-x 0.6s ease-out both",
      },
    },
  },
  plugins: [],
};
