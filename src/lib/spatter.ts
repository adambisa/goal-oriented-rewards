/**
 * Procedural generation of a single ink-stain "layer" — a main pool, cast-off
 * satellite droplets, elongated velocity streaks, fine background spatter,
 * and (for blood) tapering drips. Everything is driven off one seeded RNG
 * stream, in a fixed local coordinate space (0..STAIN_VB square) that the
 * caller then places/rotates/scales onto the card.
 *
 * The generated paths are deliberately a little rough/segmented — the
 * feTurbulence + feDisplacementMap filter applied in <Stain> does the real
 * work of making edges read as ink soaked into paper rather than vector art,
 * so we don't need to over-engineer smoothness here.
 */

import { type RNG, mulberry32, range, intRange, chance } from './rng'

export type StainMode = 'blood' | 'wine'

export interface Point {
  x: number
  y: number
}

export interface Droplet {
  cx: number
  cy: number
  r: number
  opacity: number
}

export interface Streak {
  /** teardrop shape in its own local space, point at origin, fat end at +x */
  path: string
  x: number
  y: number
  rotDeg: number
  opacity: number
}

export interface Drip {
  path: string
  opacity: number
  bead?: { cx: number; cy: number; r: number }
}

/** Parameters for the feTurbulence/feDisplacementMap "roughen" filter. */
export interface RoughenParams {
  baseFreqX: number
  baseFreqY: number
  numOctaves: number
  scale: number
  turbSeed: number
}

export type PlacementArchetype = 'corner' | 'divider'

export interface Placement {
  archetype: PlacementArchetype
  /** center position, percentage of card interior (0-100) */
  xPct: number
  yPct: number
  rotateDeg: number
  scale: number
}

export interface PoolBlot {
  path: string
  cx: number
  cy: number
  r: number
}

export interface StainData {
  seed: number
  mode: StainMode
  viewBox: number
  /** the main pool plus 0–2 smaller companion blots, main pool first */
  pools: PoolBlot[]
  satellites: Droplet[]
  streaks: Streak[]
  fineSpatter: Droplet[]
  drips: Drip[]
  placement: Placement
  roughen: RoughenParams
}

export const STAIN_VB = 240
const CENTER: Point = { x: STAIN_VB / 2, y: STAIN_VB / 2 }

/** Catmull-Rom through points, closed (loops back to start) or open. */
function smoothPath(points: Point[], closed: boolean): string {
  const p = points
  const n = p.length
  if (n < 2) return ''
  const last = closed ? n : n - 1
  let d = `M ${p[0].x.toFixed(2)} ${p[0].y.toFixed(2)} `
  for (let i = 0; i < last; i++) {
    const p0 = p[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)]
    const p1 = p[i]
    const p2 = p[closed ? (i + 1) % n : Math.min(i + 1, n - 1)]
    const p3 = p[closed ? (i + 2) % n : Math.min(i + 2, n - 1)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} `
  }
  if (closed) d += 'Z'
  return d
}

/** One irregular closed blob, centered at `center`, elongated along `angle`. */
function generateBlob(
  rng: RNG,
  center: Point,
  baseR: number,
  jitter: number,
  elongation: number,
  angle: number,
): string {
  const n = intRange(rng, 10, 15)
  const rawRadii: number[] = []
  for (let i = 0; i < n; i++) {
    rawRadii.push(baseR * (1 + range(rng, -jitter, jitter)))
  }
  // A closed Catmull-Rom spline overshoots past any point whose radius
  // differs sharply from its neighbors — a short radius next to a long one
  // makes the curve swing out into a spike well beyond either. Averaging
  // each radius with its neighbors keeps the outline irregular (still an
  // amoeba, not a circle) without that starburst artifact.
  const radii = rawRadii.map((_, i) => {
    const prev = rawRadii[(i - 1 + n) % n]
    const cur = rawRadii[i]
    const next = rawRadii[(i + 1) % n]
    return (prev + cur * 2 + next) / 4
  })

  const points: Point[] = radii.map((r, i) => {
    const t = (i / n) * Math.PI * 2
    // stretch along the given axis
    const dx = Math.cos(t) * r
    const dy = Math.sin(t) * r
    const along = dx * Math.cos(angle) + dy * Math.sin(angle)
    const perp = -dx * Math.sin(angle) + dy * Math.cos(angle)
    const ex = along * elongation
    const ey = perp
    return {
      x: center.x + ex * Math.cos(angle) - ey * Math.sin(angle),
      y: center.y + ex * Math.sin(angle) + ey * Math.cos(angle),
    }
  })
  return smoothPath(points, true)
}

function generatePool(rng: RNG, mode: StainMode, primaryAngle: number): { path: string; poolR: number } {
  const baseR = mode === 'blood' ? range(rng, 24, 34) : range(rng, 30, 42)
  // Elongate slightly along the primary spatter axis for blood; wine stays rounder.
  const elongation = mode === 'blood' ? range(rng, 1.1, 1.35) : range(rng, 1.0, 1.15)
  const jitter = mode === 'blood' ? 0.24 : 0.16
  return { path: generateBlob(rng, CENTER, baseR, jitter, elongation, primaryAngle), poolR: baseR }
}

/** 0–2 smaller secondary pools near the main one — real spatter rarely
 * lands as a single clean blot; a companion splash or two reads as more
 * convincingly "landed" than one pool with droplets scattered around it. */
function generateSecondaryPools(rng: RNG, mode: StainMode, mainR: number, primaryAngle: number): PoolBlot[] {
  const roll = rng()
  const count = roll < 0.45 ? 0 : roll < 0.8 ? 1 : 2
  const pools: PoolBlot[] = []
  for (let i = 0; i < count; i++) {
    const angle = primaryAngle + range(rng, -1.5, 1.5)
    const dist = mainR * range(rng, 0.85, 2.0)
    const cx = CENTER.x + Math.cos(angle) * dist
    const cy = CENTER.y + Math.sin(angle) * dist
    const r = mainR * range(rng, 0.3, 0.6)
    const jitter = mode === 'blood' ? range(rng, 0.2, 0.3) : range(rng, 0.14, 0.22)
    const elongation = range(rng, 1.0, 1.2)
    const blobAngle = range(rng, 0, Math.PI * 2)
    pools.push({ path: generateBlob(rng, { x: cx, y: cy }, r, jitter, elongation, blobAngle), cx, cy, r })
  }
  return pools
}

function generateSatellites(rng: RNG, mode: StainMode, poolR: number, primaryAngle: number): Droplet[] {
  const count = mode === 'blood' ? intRange(rng, 16, 28) : intRange(rng, 22, 36)
  const spreadExp = mode === 'blood' ? 2.1 : 1.3 // higher = more concentrated near pool
  const maxDist = mode === 'blood' ? poolR * 3.2 : poolR * 2.3
  const directional = mode === 'blood'

  const drops: Droplet[] = []
  for (let i = 0; i < count; i++) {
    const distRatio = Math.pow(rng(), spreadExp)
    const dist = poolR * 0.35 + distRatio * maxDist
    let angle: number
    if (directional) {
      // bias around the primary spatter direction, wider cone the further out
      const spread = 0.6 + distRatio * 1.8
      angle = primaryAngle + range(rng, -spread, spread)
    } else {
      angle = range(rng, 0, Math.PI * 2)
    }
    const cx = CENTER.x + Math.cos(angle) * dist
    const cy = CENTER.y + Math.sin(angle) * dist
    const r = Math.max(0.5, range(rng, 1, mode === 'blood' ? 5.5 : 6.5) * (1 - distRatio * 0.55))
    const opacity = range(rng, 0.75, 1)
    drops.push({ cx, cy, r, opacity })
  }
  return drops
}

function teardropPath(length: number, width: number): string {
  const w = width / 2
  return (
    `M 0 0 ` +
    `Q ${(length * 0.15).toFixed(2)} ${(-w).toFixed(2)}, ${(length * 0.5).toFixed(2)} ${(-w * 0.6).toFixed(2)} ` +
    `Q ${length.toFixed(2)} ${(-w * 0.15).toFixed(2)}, ${length.toFixed(2)} 0 ` +
    `Q ${length.toFixed(2)} ${(w * 0.15).toFixed(2)}, ${(length * 0.5).toFixed(2)} ${(w * 0.6).toFixed(2)} ` +
    `Q ${(length * 0.15).toFixed(2)} ${w.toFixed(2)}, 0 0 Z`
  )
}

function generateStreaks(rng: RNG, mode: StainMode, poolR: number, primaryAngle: number): Streak[] {
  const count = mode === 'blood' ? intRange(rng, 3, 7) : intRange(rng, 1, 3)
  const streaks: Streak[] = []
  for (let i = 0; i < count; i++) {
    const spread = mode === 'blood' ? 0.9 : 1.4
    const angle = primaryAngle + range(rng, -spread, spread)
    const dist = poolR * range(rng, 0.9, 1.6)
    const length = mode === 'blood' ? range(rng, 10, 26) : range(rng, 6, 14)
    const width = mode === 'blood' ? range(rng, 3, 6) : range(rng, 4, 8)
    const x = CENTER.x + Math.cos(angle) * dist
    const y = CENTER.y + Math.sin(angle) * dist
    const rotDeg = (angle * 180) / Math.PI
    streaks.push({
      path: teardropPath(length, width),
      x,
      y,
      rotDeg,
      opacity: range(rng, 0.85, 1),
    })
  }
  return streaks
}

function generateFineSpatter(rng: RNG, mode: StainMode, poolR: number, primaryAngle: number): Droplet[] {
  const count = mode === 'blood' ? intRange(rng, 35, 55) : intRange(rng, 55, 90)
  const directional = mode === 'blood'
  const maxDist = STAIN_VB * 0.62
  const drops: Droplet[] = []
  for (let i = 0; i < count; i++) {
    const distRatio = Math.pow(rng(), 1.15)
    const dist = poolR * 0.6 + distRatio * (maxDist - poolR * 0.6)
    let angle: number
    if (directional && chance(rng, 0.75)) {
      angle = primaryAngle + range(rng, -1.1, 1.1)
    } else {
      angle = range(rng, 0, Math.PI * 2)
    }
    const cx = CENTER.x + Math.cos(angle) * dist
    const cy = CENTER.y + Math.sin(angle) * dist
    if (cx < -10 || cx > STAIN_VB + 10 || cy < -10 || cy > STAIN_VB + 10) continue
    const r = range(rng, 0.25, 1.2)
    const opacity = range(rng, 0.4, 0.9)
    drops.push({ cx, cy, r, opacity })
  }
  return drops
}

function generateDrips(rng: RNG, poolR: number): Drip[] {
  const count = intRange(rng, 1, 3)
  const drips: Drip[] = []
  for (let i = 0; i < count; i++) {
    // start near the lower edge of the pool
    const startAngle = Math.PI / 2 + range(rng, -0.7, 0.7)
    const startX = CENTER.x + Math.cos(startAngle) * poolR * range(rng, 0.55, 0.85)
    const startY = CENTER.y + Math.sin(startAngle) * poolR * range(rng, 0.55, 0.85)
    const length = range(rng, 22, 68)
    const segments = intRange(rng, 4, 6)
    const startWidth = range(rng, 4, 7.5)

    const left: Point[] = []
    const right: Point[] = []
    let x = startX
    let y = startY
    let driftVel = range(rng, -0.6, 0.6)
    for (let s = 0; s <= segments; s++) {
      const t = s / segments
      const segY = startY + t * length
      driftVel += range(rng, -0.5, 0.5)
      x += driftVel * (length / segments) * 0.15
      y = segY
      const w = Math.max(0.3, startWidth * (1 - t) ** 1.4)
      left.push({ x: x - w / 2, y })
      right.push({ x: x + w / 2, y })
    }
    const leftPath = smoothPath(left, false)
    const rightPath = smoothPath([...right].reverse(), false)
    // Stitch: left edge top-to-bottom, jump to the (matching) start of the
    // right edge, then follow the right edge bottom-to-top and close back to
    // the top of the left edge — one continuous tapering outline.
    const bottomRight = right[right.length - 1]
    const rightCurves = rightPath.replace(/^M [^ ]+ [^ ]+ /, '')
    const path = `${leftPath} L ${bottomRight.x.toFixed(2)} ${bottomRight.y.toFixed(2)} ${rightCurves} Z`

    const bead = chance(rng, 0.5)
      ? { cx: x, cy: y + range(rng, 1, 3), r: range(rng, 1.8, 3.6) }
      : undefined

    drips.push({ path, opacity: range(rng, 0.85, 1), bead })
  }
  return drips
}

function generatePlacement(rng: RNG): Placement {
  const archetype: PlacementArchetype = chance(rng, 0.58) ? 'corner' : 'divider'
  if (archetype === 'corner') {
    const corners = [
      { x: 20, y: 18 },
      { x: 80, y: 18 },
      { x: 20, y: 82 },
      { x: 80, y: 82 },
    ]
    const c = corners[intRange(rng, 0, corners.length - 1)]
    return {
      archetype,
      xPct: c.x + range(rng, -6, 6),
      yPct: c.y + range(rng, -6, 6),
      rotateDeg: range(rng, -35, 35),
      scale: range(rng, 0.5, 0.78),
    }
  }
  return {
    archetype,
    xPct: range(rng, 32, 68),
    yPct: 50 + range(rng, -5, 5),
    rotateDeg: range(rng, -18, 18),
    scale: range(rng, 0.62, 0.95),
  }
}

function generateRoughen(rng: RNG): RoughenParams {
  // Finer noise + modest displacement reads as capillary feathering at the
  // ink/paper edge. Coarser frequency or a bigger scale turns the outline
  // into a jagged starburst instead — the irregular *shape* already comes
  // from the pool's own point jitter, this filter just roughs the boundary.
  return {
    baseFreqX: range(rng, 0.07, 0.11),
    baseFreqY: range(rng, 0.07, 0.11),
    numOctaves: 2,
    scale: range(rng, 2.4, 4),
    turbSeed: intRange(rng, 1, 999),
  }
}

export function generateStain(seed: number, mode: StainMode): StainData {
  const rng = mulberry32(seed + (mode === 'blood' ? 0 : 99991))
  const placement = generatePlacement(rng)
  const primaryAngle = range(rng, 0, Math.PI * 2)

  const { path: mainPoolPath, poolR } = generatePool(rng, mode, primaryAngle)
  const secondaryPools = generateSecondaryPools(rng, mode, poolR, primaryAngle)
  const pools: PoolBlot[] = [{ path: mainPoolPath, cx: CENTER.x, cy: CENTER.y, r: poolR }, ...secondaryPools]
  const satellites = generateSatellites(rng, mode, poolR, primaryAngle)
  const streaks = generateStreaks(rng, mode, poolR, primaryAngle)
  const fineSpatter = generateFineSpatter(rng, mode, poolR, primaryAngle)
  const drips = mode === 'blood' ? generateDrips(rng, poolR) : []
  const roughen = generateRoughen(rng)

  return {
    seed,
    mode,
    viewBox: STAIN_VB,
    pools,
    satellites,
    streaks,
    fineSpatter,
    drips,
    placement,
    roughen,
  }
}
