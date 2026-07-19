/**
 * PNG/SVG export for the card.
 *
 * The card is built entirely from native SVG (<text>/<tspan>, <path>,
 * <circle>) rather than a <foreignObject> of HTML — deliberately, because
 * Chromium taints the canvas for any SVG containing a foreignObject once
 * it's rasterized via drawImage, which would silently break PNG export.
 *
 * The live preview picks up @font-face from the page stylesheet, but a
 * serialized copy of the SVG (rasterized to PNG, or downloaded standalone)
 * is rendered in a *detached* context — a blob: URL loaded into an <img>,
 * or opened in another application — which doesn't inherit that stylesheet.
 * So we inline the three @font-face rules as base64 data: URIs directly
 * into the exported markup, making it fully self-contained.
 */

// `?inline` forces Vite to embed these as base64 data URIs (regardless of
// file size) rather than emitting a hashed file URL. The exported SVG is
// rendered in a *detached* context (a blob: URL with no meaningful base to
// resolve relative/root-relative paths against), so a normal asset URL
// either 404s there or — worse — gets the canvas flagged as tainted by the
// browser's cross-origin heuristics. A data: URI sidesteps all of that and
// also makes "Download SVG" fully self-contained for whoever opens it.
import fellRegularUrl from '../assets/fonts/IMFellEnglish-Regular.woff2?inline'
import fellItalicUrl from '../assets/fonts/IMFellEnglish-Italic.woff2?inline'
import unifrakturUrl from '../assets/fonts/UnifrakturCook-Bold.woff2?inline'

const EXPORT_STYLE = `
@font-face {
  font-family: 'IM Fell English';
  font-style: normal;
  font-weight: 400;
  src: url('${fellRegularUrl}') format('woff2');
}
@font-face {
  font-family: 'IM Fell English';
  font-style: italic;
  font-weight: 400;
  src: url('${fellItalicUrl}') format('woff2');
}
@font-face {
  font-family: 'UnifrakturCook';
  font-style: normal;
  font-weight: 700;
  src: url('${unifrakturUrl}') format('woff2');
}
`

/** Wait for @font-face fonts to be ready before rasterizing, so glyphs
 * aren't drawn in a fallback serif on the first export. */
async function ensureFontsReady(): Promise<void> {
  if ('fonts' in document) {
    try {
      await Promise.all([
        document.fonts.load("400 19px 'IM Fell English'"),
        document.fonts.load("italic 400 19px 'IM Fell English'"),
        document.fonts.load("700 3em 'UnifrakturCook'"),
      ])
      await document.fonts.ready
    } catch {
      // best-effort; export continues even if font readiness can't be confirmed
    }
  }
}

function serializeCardSvg(svgEl: SVGSVGElement): string {
  const clone = svgEl.cloneNode(true) as SVGSVGElement
  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  styleEl.textContent = EXPORT_STYLE

  let defs = clone.querySelector('defs')
  if (!defs) {
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs')
    clone.insertBefore(defs, clone.firstChild)
  }
  defs.appendChild(styleEl)

  const serialized = new XMLSerializer().serializeToString(clone)
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serialized}`
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to rasterize card SVG'))
    img.src = src
  })
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export interface RasterOptions {
  wmm: number
  hmm: number
  /** print-quality target resolution */
  dpi?: number
  filename?: string
  paperColor?: string
}

export async function downloadCardPng(svgEl: SVGSVGElement, opts: RasterOptions): Promise<void> {
  await ensureFontsReady()
  const dpi = opts.dpi ?? 300
  const pxW = Math.round((opts.wmm / 25.4) * dpi)
  const pxH = Math.round((opts.hmm / 25.4) * dpi)

  const svgString = serializeCardSvg(svgEl)
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  try {
    const img = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = pxW
    canvas.height = pxH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')
    ctx.fillStyle = opts.paperColor ?? '#f5f1e8'
    ctx.fillRect(0, 0, pxW, pxH)
    ctx.drawImage(img, 0, 0, pxW, pxH)

    const pngBlob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png'),
    )
    triggerDownload(pngBlob, opts.filename ?? 'barovia-card.png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function downloadCardSvg(svgEl: SVGSVGElement, filename = 'barovia-card.svg'): void {
  const svgString = serializeCardSvg(svgEl)
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  triggerDownload(blob, filename)
}
