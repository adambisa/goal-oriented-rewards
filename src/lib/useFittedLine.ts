import { useEffect, useState } from 'react'
import { measureTextWidth } from './wrapText'

export interface FitLineOptions {
  fontFamily: string
  fontStyle?: 'normal' | 'italic'
  fontWeight?: string | number
  baseFontSize: number
  minFontSize: number
  maxWidth: number
}

export interface FittedLine {
  fontSize: number
}

function computeFit(text: string, opts: FitLineOptions): FittedLine {
  let fontSize = opts.baseFontSize
  while (fontSize > opts.minFontSize && measureTextWidth(text, { ...opts, fontSize }) > opts.maxWidth) {
    fontSize -= 1
  }
  return { fontSize }
}

/** Shrinks (never wraps) a single line of text to fit maxWidth — for short,
 * one-line fields like a player name where wrapping would look wrong. */
export function useFittedLine(text: string, opts: FitLineOptions): FittedLine {
  const [result, setResult] = useState<FittedLine>(() => computeFit(text, opts))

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
  }, [text, opts.fontFamily, opts.fontStyle, opts.fontWeight, opts.baseFontSize, opts.minFontSize, opts.maxWidth])

  return result
}
