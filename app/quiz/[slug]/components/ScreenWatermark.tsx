// app/quiz/[slug]/components/ScreenWatermark.tsx
"use client";

// Renders a faint, tiled, per-student watermark across the ENTIRE viewport
// (not a logo in one corner) while a quiz is in progress. The point isn't to
// stop a screenshot or photo from being taken — nothing a website runs can
// do that, see the conversation this came from — it's to make sure that if
// one is taken and shared, it's traceable back to the specific student and
// attempt, wherever the image gets cropped.
//
// Why a repeating background-image instead of a grid of DOM nodes: one
// <div> with a tiled background covers any viewport size and survives
// scroll/resize with zero extra elements, so a crop centered anywhere on
// the screen still lands on at least one full tile.

import { useMemo } from "react";

export interface ScreenWatermarkProps {
  // Short per-attempt identity line, e.g. "Jane Doe · jane@example.com".
  label: string;
  // Attempt start time, included so two screenshots of the same student's
  // retake (if ever allowed) aren't indistinguishable from one another.
  timestamp: string;
}

function escapeForSvgText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildTileDataUri(line1: string, line2: string): string {
  const a = escapeForSvgText(line1);
  const b = escapeForSvgText(line2);
  // A single rotated two-line tile, repeated by CSS background-repeat.
  // Kept deliberately low-contrast (works in both light/dark via
  // currentColor-ish gray at low opacity) and small enough that several
  // tiles always fall within any reasonably-cropped screenshot.
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="360" height="200">
      <g transform="rotate(-30 180 100)" font-family="system-ui, -apple-system, sans-serif" font-size="13" fill="rgba(127,127,127,0.32)" text-anchor="middle">
        <text x="180" y="96">${a}</text>
        <text x="180" y="114">${b}</text>
      </g>
    </svg>`.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export default function ScreenWatermark({
  label,
  timestamp,
}: ScreenWatermarkProps) {
  const backgroundImage = useMemo(() => {
    const when = new Date(timestamp);
    const line2 = Number.isNaN(when.getTime())
      ? timestamp
      : when.toLocaleString();
    return `url("${buildTileDataUri(label, line2)}")`;
  }, [label, timestamp]);

  return (
    // aria-hidden + pointer-events: none — this is purely a visual/forensic
    // mark, never an obstruction: it must not intercept clicks, taps, or
    // text selection on the real quiz content underneath, and it must not
    // be announced to screen readers.
    <div
      aria-hidden="true"
      className="screen-watermark"
      style={{ backgroundImage }}
    />
  );
}
