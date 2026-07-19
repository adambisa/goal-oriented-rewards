import { useEffect, useState } from 'react'
import { wrapText } from './wrapText'

export interface FitTextOptions {
  fontFamily: string
  fontStyle?: 'normal' | 'italic'
  fontWeight?: string | number
  baseFontSize: number
  minFontSize: number
  lineHeightRatio: number
  maxWidth: number
  maxHeight: number
}

export interface FittedText {
  lines: string[]
  fontSize: number
  lineHeight: number
}

function computeFit(text: string, opts: FitTextOptions): FittedText {
  let fontSize = opts.baseFontSize
  const wrap = (size: number) =>
    wrapText(text, {
      fontFamily: opts.fontFamily,
      fontStyle: opts.fontStyle,
      fontWeight: opts.fontWeight,
      fontSize: size,
      maxWidth: opts.maxWidth,
    })

  let lines = wrap(fontSize)
  // Shrink in whole-unit steps until the wrapped block fits the zone, or we
  // hit the floor — smaller text also re-wraps to fewer/shorter lines, so
  // this converges quickly (bounded by baseFontSize - minFontSize steps).
  while (lines.length * fontSize * opts.lineHeightRatio > opts.maxHeight && fontSize > opts.minFontSize) {
    fontSize -= 1
    lines = wrap(fontSize)
  }
  return { lines, fontSize, lineHeight: fontSize * opts.lineHeightRatio }
}

/** Wraps + shrinks `text` to fit within maxWidth × maxHeight, re-fitting once
 * webfonts finish loading (initial measurement uses the browser's fallback
 * font substitute before `document.fonts.ready` resolves). */
export function useFittedText(text: string, opts: FitTextOptions): FittedText {
  const [result, setResult] = useState<FittedText>(() => computeFit(text, opts))

  useEffect(() => {
    setResult(computeFit(text, opts))
    let cancelled = false
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (!cancelled) setResult(computeFit(text, opts))
      })
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    text,
    opts.fontFamily,
    opts.fontStyle,
    opts.fontWeight,
    opts.baseFontSize,
    opts.minFontSize,
    opts.lineHeightRatio,
    opts.maxWidth,
    opts.maxHeight,
  ])

  return result
}
