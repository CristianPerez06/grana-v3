/**
 * The longest side a photo is sent at. The reader's model shrinks anything
 * whose long edge is past this, so a tall receipt sent at 1568 px WIDE was
 * uploaded at ~2.5x the pixels the model ever looked at. Measured on real
 * receipts (2026-12-10): same total, date, currency and category, at 40% of
 * the bytes.
 */
export const MAX_LONG_EDGE = 1568

/** JPEG quality, 0–1. 0.7 saved little more and flagged more fields unreadable. */
export const JPEG_QUALITY = 0.85

/**
 * The size to send a `width` × `height` photo at (already upright): the long
 * edge capped at `MAX_LONG_EDGE`, the proportion kept, never enlarged.
 */
export function scanPhotoSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_LONG_EDGE / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}
