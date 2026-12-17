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
        // 押下の縮み。押しているあいだは速く、離すとゆっくり（globals.css の --press-dur）
        press: "var(--press-dur)",
      },
      transitionTimingFunction: {
        DEFAULT: "var(--ease-enter)",
        enter: "var(--ease-enter)",
        exit: "var(--ease-exit)",
        spring: "var(--ease-spring)",
      },
      colors: {
        surface: "var(--color-surface)",
        navy: "#092040",
        yellow: "#FCBC2A",
        // 以下は globals.css の :root が正。不透明度つきの値なので /70 などの指定は重ねない
        persimmon: "var(--color-persimmon)",
        "navy-sub": "var(--color-navy-sub)",
        line: "var(--color-line)",
        "line-strong": "var(--color-line-strong)",
      },
      // 押したときの縮み（globals.css の --press-scale）。active:scale-press / active:scale-press-wide
      scale: {
        press: "var(--press-scale)",
        "press-wide": "var(--press-scale-wide)",
      },
      borderRadius: {
        card: "var(--radius-card)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
      },
      spacing: {
        // top-sticky で使う
        sticky: "var(--sticky-top)",
      },
      fontFamily: {
        sans: ["var(--font-noto-sans-jp)", "Noto Sans JP", "sans-serif"],
      },
    },
  },
  plugins: [],
}