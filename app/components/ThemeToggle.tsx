"use client";

// Manual light/dark/system theme switcher. Rendered once in the root
// layout so it's available on every page (home, quiz-taking flow, admin).
//
// The app already had a full dark palette defined purely via
// `@media (prefers-color-scheme: dark)` in globals.css — this component
// adds an explicit override on top of that: it writes `data-theme` on
// <html> ("light" | "dark"), which globals.css gives higher precedence
// than the OS preference. "system" removes the attribute entirely,
// falling back to whatever the OS says, same as before this existed.
//
// The choice is persisted in localStorage("theme") and re-applied by an
// inline script in app/layout.tsx *before* hydration, so there's no
// flash of the wrong theme on reload — see the comment there for why
// that has to be a plain <script>, not an effect in this component.

import { useEffect, useState } from "react";

type ThemeChoice = "system" | "light" | "dark";

const STORAGE_KEY = "theme";
const ORDER: ThemeChoice[] = ["system", "light", "dark"];
const LABEL: Record<ThemeChoice, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};
const ICON: Record<ThemeChoice, string> = {
  system: "🖥️",
  light: "☀️",
  dark: "🌙",
};

function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", choice);
  }
}

export default function ThemeToggle() {
  // Starts "system" on the server and on first client render (matching
  // the no-JS/pre-hydration default) — the real stored value is read in
  // an effect, one tick after mount, to avoid a hydration mismatch.
  const [theme, setTheme] = useState<ThemeChoice>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY) as ThemeChoice | null;
    if (stored && ORDER.includes(stored)) {
      setTheme(stored);
    }
    setMounted(true);
  }, []);

  function cycle() {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    setTheme(next);
    applyTheme(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }

  // Avoid rendering a label that might not match what the inline script
  // already applied, for the one frame before this effect runs.
  if (!mounted) {
    return (
      <button
        type="button"
        className="theme-toggle"
        aria-label="Toggle color theme"
        disabled
      >
        🖥️
      </button>
    );
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={cycle}
      aria-label={`Color theme: ${LABEL[theme]}. Click to change.`}
      title={`Theme: ${LABEL[theme]} (click to change)`}
    >
      <span aria-hidden="true">{ICON[theme]}</span>
      <span className="theme-toggle-label">{LABEL[theme]}</span>
    </button>
  );
}
