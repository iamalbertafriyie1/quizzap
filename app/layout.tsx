import type { Metadata } from "next";
import "./globals.css";
import ThemeToggle from "./components/ThemeToggle";

export const metadata: Metadata = {
  title: "QuizApp",
  description: "Quiz platform",
};

// Applies a saved theme choice to <html> before React hydrates, so a
// returning visitor who picked "dark" never sees a flash of the light
// theme (or vice versa) while JS loads. This has to be a plain inline
// script run synchronously in <head> — a useEffect in ThemeToggle would
// run after first paint, which is exactly the flash this avoids.
// Wrapped in try/catch: localStorage can throw in rare cases (e.g. some
// privacy modes), and failing open to the OS-preference default (no
// data-theme attribute) is the right fallback, same as this script never
// having run at all.
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var t = localStorage.getItem("theme");
    if (t === "dark" || t === "light") {
      document.documentElement.setAttribute("data-theme", t);
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeToggle />
        {children}
      </body>
    </html>
  );
}
