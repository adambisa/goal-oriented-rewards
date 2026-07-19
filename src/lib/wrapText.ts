/**
 * Greedy word-wrap using real canvas font metrics, so wrapped SVG <text>
 * lines match the font actually being rendered rather than a guessed
 * character-count heuristic.
 *
 * Native SVG <text> was chosen over a <foreignObject> (which would give
 * free CSS text-wrapping) specifically because Chromium taints the canvas
 * for any SVG containing foreignObject when it's rasterized via drawImage —
 * that would silently break PNG export. Plain <text> has no such problem.
 */

export interface WrapOptions {
  fontFamily: string
  fontSize: number
  fontStyle?: 'normal' | 'italic'
  fontWeight?: string | number
  maxWidth: number
}

let measureCanvas: HTMLCanvasElement | null = null

function getMeasureCtx(): CanvasRenderingContext2D {
  if (!measureCanvas) measureCanvas = document.createElement('canvas')
  const ctx = measureCanvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable')
  return ctx
}

export function measureTextWidth(
  text: string,
  opts: { fontFamily: string; fontSize: number; fontStyle?: 'normal' | 'italic'; fontWeight?: string | number },
): number {
  const ctx = getMeasureCtx()
  ctx.font = `${opts.fontStyle ?? 'normal'} ${opts.fontWeight ?? 400} ${opts.fontSize}px ${opts.fontFamily}`
  return ctx.measureText(text).width
}

export function wrapText(text: string, opts: WrapOptions): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []

  const ctx = getMeasureCtx()
  ctx.font = `${opts.fontStyle ?? 'normal'} ${opts.fontWeight ?? 400} ${opts.fontSize}px ${opts.fontFamily}`

  const lines: string[] = []
  let current = words[0]
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`
    if (ctx.measureText(candidate).width <= opts.maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}
