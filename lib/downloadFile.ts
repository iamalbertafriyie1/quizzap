// Tiny client-side helper for triggering a browser download of in-memory
// content (no server round trip). Used by the results export feature, but
// deliberately generic so anything else that needs a client-side "Save as"
// can reuse it.

export function downloadBlob(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  // Not all browsers honor a detached click, so the anchor is briefly
  // attached to the DOM.
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Give the browser a tick to pick up the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
