export type CardSizeId = 'tarot' | 'poker'

export interface CardSize {
  id: CardSizeId
  label: string
  wmm: number
  hmm: number
}

export const CARD_SIZES: Record<CardSizeId, CardSize> = {
  tarot: { id: 'tarot', label: 'Tarot (70 × 120mm)', wmm: 70, hmm: 120 },
  poker: { id: 'poker', label: 'Poker (63 × 88mm)', wmm: 63, hmm: 88 },
}

/** SVG user-space units per mm — gives sub-mm precision for hairlines etc. */
export const UNITS_PER_MM = 10

export function viewBoxFor(size: CardSize): { w: number; h: number } {
  return { w: size.wmm * UNITS_PER_MM, h: size.hmm * UNITS_PER_MM }
}
