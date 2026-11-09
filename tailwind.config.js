/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // タッチ端末でタップ後に hover が残らないよう、hover: はホバー可能な環境だけで効かせる
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      // DEFAULT: 時間・カーブを書いていない transition-colors なども、トークン（reduce で 1ms になる）に乗せる
      transitionDuration: {
        DEFAULT: "var(--dur-fast)",
        fast: "var(--dur-fast)",
        base: "var(--dur-base)",
        slow: "var(--dur-slow)",
      },
      transitionTimingFunction: {
        DEFAULT: "var(--ease-enter)",
        enter: "var(--ease-enter)",
        exit: "var(--ease-exit)",
        spring: "var(--ease-spring)",
      },
      colors: {
        navy: "#092040",
        yellow: "#FCBC2A",
      },
      fontFamily: {
        sans: ["var(--font-noto-sans-jp)", "Noto Sans JP", "sans-serif"],
      },
    },
  },
  plugins: [],
}