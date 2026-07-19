import { forwardRef, useMemo } from 'react'
import type { CardSize } from '../lib/cardSizes'
import { UNITS_PER_MM, viewBoxFor } from '../lib/cardSizes'
import type { StainMode } from '../lib/spatter'
import { generateStain } from '../lib/spatter'
import { Stain } from './Stain'
import { useFittedText } from '../lib/useFittedText'
import { useFittedLine } from '../lib/useFittedLine'

export interface CardProps {
  player: string
  goal: string
  reward: string
  seed: number
  mode: StainMode
  size: CardSize
}

const INK = '#111111'
const PAPER = '#f5f1e8'
const BODY_FONT = "'IM Fell English', Georgia, 'Times New Roman', serif"
const BLACKLETTER_FONT = "'UnifrakturCook', serif"

const MARGIN_MM = 4 // outer margin to the hairline frame
const CONTENT_INSET_MM = 8 // frame to text content
const DIVIDER_GAP_MM = 5 // gap from each text zone to the divider line

const LABEL_SIZE = 24 // 2.4mm
const BODY_SIZE = 33 // 3.3mm
const BODY_MIN_SIZE = 20 // 2.0mm — floor for the shrink-to-fit on long text
const BODY_LINE_HEIGHT_RATIO = 1.34
const GLYPH_SIZE = 92 // 9.2mm decorative top glyph, goal zone only

const PLAYER_LABEL_SIZE = 18 // 1.8mm — smaller than GOAL/REWARD, secondary info
const PLAYER_NAME_SIZE = 26 // 2.6mm
const PLAYER_NAME_MIN_SIZE = 15 // 1.5mm — shrink floor for long names
const PLAYER_ROW_H = PLAYER_LABEL_SIZE * 1.4 + 8 + PLAYER_NAME_SIZE * 1.35 + 16

interface ZoneLayout {
  glyphCenterY?: number
  labelCenterY: number
  ruleY: number
  textAreaTop: number
  textAreaCenterY: number
  textAreaHeight: number
}

function layoutZone(top: number, height: number, withGlyph: boolean): ZoneLayout {
  let cursor = top
  let glyphCenterY: number | undefined
  if (withGlyph) {
    const glyphRowH = GLYPH_SIZE * 1.08
    glyphCenterY = cursor + glyphRowH / 2
    cursor += glyphRowH
  }
  const labelRowH = LABEL_SIZE * 1.5
  const labelCenterY = cursor + LABEL_SIZE * 0.72
  const ruleY = cursor + labelRowH - 6
  cursor += labelRowH + 18

  const textAreaTop = cursor
  const textAreaHeight = Math.max(0, top + height - textAreaTop)
  const textAreaCenterY = textAreaTop + textAreaHeight / 2

  return { glyphCenterY, labelCenterY, ruleY, textAreaTop, textAreaCenterY, textAreaHeight }
}

function TextBlock({
  lines,
  fontSize,
  lineHeight,
  centerX,
  centerY,
  placeholder,
}: {
  lines: string[]
  fontSize: number
  lineHeight: number
  centerX: number
  centerY: number
  placeholder: boolean
}) {
  const totalHeight = lines.length * lineHeight
  const firstCenter = centerY - totalHeight / 2 + lineHeight / 2
  return (
    <text
      x={centerX}
      textAnchor="middle"
      fontFamily={BODY_FONT}
      fontSize={fontSize}
      fontStyle={placeholder ? 'italic' : 'normal'}
      fill={INK}
      opacity={placeholder ? 0.4 : 1}
    >
      {lines.map((line, i) => (
        <tspan key={i} x={centerX} y={firstCenter + i * lineHeight} dominantBaseline="central">
          {line}
        </tspan>
      ))}
    </text>
  )
}

export const Card = forwardRef<SVGSVGElement, CardProps>(function Card(
  { player, goal, reward, seed, mode, size },
  ref,
) {
  const { w, h } = viewBoxFor(size)
  const stain = useMemo(() => generateStain(seed, mode), [seed, mode])

  const margin = MARGIN_MM * UNITS_PER_MM
  const contentInset = CONTENT_INSET_MM * UNITS_PER_MM
  const gap = DIVIDER_GAP_MM * UNITS_PER_MM
  const midY = h / 2
  const contentW = w - contentInset * 2
  const centerX = w / 2

  const playerLabelCenterY = contentInset + PLAYER_LABEL_SIZE * 0.7
  const playerNameCenterY = contentInset + PLAYER_LABEL_SIZE * 1.4 + 8 + PLAYER_NAME_SIZE * 0.68

  const goalTop = contentInset + PLAYER_ROW_H
  const goalHeight = midY - gap - goalTop
  const rewardTop = midY + gap
  const rewardHeight = h - contentInset - rewardTop

  const goalZone = layoutZone(goalTop, goalHeight, true)
  const rewardZone = layoutZone(rewardTop, rewardHeight, false)

  const playerTrimmed = player.trim()
  const goalTrimmed = goal.trim()
  const rewardTrimmed = reward.trim()
  const playerPlaceholder = 'Unknown Wanderer'
  const goalPlaceholder = 'Recover what was lost…'
  const rewardPlaceholder = 'A boon, fairly earned…'
  const playerSource = playerTrimmed || playerPlaceholder
  const goalSource = goalTrimmed || goalPlaceholder
  const rewardSource = rewardTrimmed || rewardPlaceholder

  const playerFit = useFittedLine(playerSource, {
    fontFamily: BODY_FONT,
    fontStyle: playerTrimmed ? 'normal' : 'italic',
    baseFontSize: PLAYER_NAME_SIZE,
    minFontSize: PLAYER_NAME_MIN_SIZE,
    maxWidth: contentW,
  })

  const goalFit = useFittedText(goalSource, {
    fontFamily: BODY_FONT,
    fontStyle: goalTrimmed ? 'normal' : 'italic',
    baseFontSize: BODY_SIZE,
    minFontSize: BODY_MIN_SIZE,
    lineHeightRatio: BODY_LINE_HEIGHT_RATIO,
    maxWidth: contentW,
    maxHeight: goalZone.textAreaHeight,
  })
  const rewardFit = useFittedText(rewardSource, {
    fontFamily: BODY_FONT,
    fontStyle: rewardTrimmed ? 'normal' : 'italic',
    baseFontSize: BODY_SIZE,
    minFontSize: BODY_MIN_SIZE,
    lineHeightRatio: BODY_LINE_HEIGHT_RATIO,
    maxWidth: contentW,
    maxHeight: rewardZone.textAreaHeight,
  })

  const glyphChar = goalTrimmed ? [...goalTrimmed][0].toUpperCase() : 'G'
  const dividerHalfWidth = contentW * 0.32

  return (
    <svg
      ref={ref}
      className="barovia-card"
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      xmlns="http://www.w3.org/2000/svg"
      xmlnsXlink="http://www.w3.org/1999/xlink"
    >
      <defs>
        <filter id="bcf-paper-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
        </filter>
      </defs>

      {/* paper */}
      <rect x={0} y={0} width={w} height={h} fill={PAPER} />
      <rect x={0} y={0} width={w} height={h} fill="#000" filter="url(#bcf-paper-grain)" opacity={0.035} />

      {/* ink stain, sits beneath the text so glyphs stay legible over it */}
      <Stain data={stain} cardWidth={w} cardHeight={h} />

      {/* hairline frame */}
      <rect
        x={margin}
        y={margin}
        width={w - margin * 2}
        height={h - margin * 2}
        fill="none"
        stroke={INK}
        strokeWidth={2.2}
      />

      {/* PLAYER row — a lighter, secondary line, no rule beneath (unlike
          GOAL/REWARD) to keep the visual hierarchy clear */}
      <text
        x={centerX}
        y={playerLabelCenterY}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={BODY_FONT}
        fontSize={PLAYER_LABEL_SIZE}
        letterSpacing={PLAYER_LABEL_SIZE * 0.28}
        fill={INK}
      >
        PLAYER
      </text>
      <text
        x={centerX}
        y={playerNameCenterY}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={BODY_FONT}
        fontSize={playerFit.fontSize}
        fontStyle={playerTrimmed ? 'normal' : 'italic'}
        opacity={playerTrimmed ? 1 : 0.4}
        fill={INK}
      >
        {playerSource}
      </text>

      {/* GOAL zone */}
      <text
        x={centerX}
        y={goalZone.glyphCenterY}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={BLACKLETTER_FONT}
        fontSize={GLYPH_SIZE}
        fill={INK}
      >
        {glyphChar}
      </text>
      <text
        x={centerX}
        y={goalZone.labelCenterY}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={BODY_FONT}
        fontSize={LABEL_SIZE}
        letterSpacing={LABEL_SIZE * 0.28}
        fill={INK}
      >
        GOAL
      </text>
      <line
        x1={centerX - contentW * 0.22}
        y1={goalZone.ruleY}
        x2={centerX + contentW * 0.22}
        y2={goalZone.ruleY}
        stroke={INK}
        strokeWidth={1.4}
      />
      <TextBlock
        lines={goalFit.lines}
        fontSize={goalFit.fontSize}
        lineHeight={goalFit.lineHeight}
        centerX={centerX}
        centerY={goalZone.textAreaCenterY}
        placeholder={!goalTrimmed}
      />

      {/* divider */}
      <g stroke={INK} strokeWidth={1.6}>
        <line x1={centerX - dividerHalfWidth} y1={midY} x2={centerX - 14} y2={midY} />
        <line x1={centerX + 14} y1={midY} x2={centerX + dividerHalfWidth} y2={midY} />
        <path
          d={`M ${centerX} ${midY - 8} L ${centerX + 6} ${midY} L ${centerX} ${midY + 8} L ${centerX - 6} ${midY} Z`}
          fill={INK}
          stroke="none"
        />
      </g>

      {/* REWARD zone */}
      <text
        x={centerX}
        y={rewardZone.labelCenterY}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily={BODY_FONT}
        fontSize={LABEL_SIZE}
        letterSpacing={LABEL_SIZE * 0.28}
        fill={INK}
      >
        REWARD
      </text>
      <line
        x1={centerX - contentW * 0.22}
        y1={rewardZone.ruleY}
        x2={centerX + contentW * 0.22}
        y2={rewardZone.ruleY}
        stroke={INK}
        strokeWidth={1.4}
      />
      <TextBlock
        lines={rewardFit.lines}
        fontSize={rewardFit.fontSize}
        lineHeight={rewardFit.lineHeight}
        centerX={centerX}
        centerY={rewardZone.textAreaCenterY}
        placeholder={!rewardTrimmed}
      />
    </svg>
  )
})
