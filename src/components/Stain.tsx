import type { StainData, StainMode } from '../lib/spatter'

interface StainProps {
  data: StainData
  /** card interior dimensions, in the parent SVG's user-space units */
  cardWidth: number
  cardHeight: number
}

// The card itself is strictly black-and-white — the stain is the one
// deliberate spot of color, and its shade differentiates blood from wine.
const STAIN_COLOR: Record<StainMode, string> = {
  blood: '#7c0f0f',
  wine: '#4e1228',
}

/**
 * Renders a generated ink stain as an SVG layer: fine spatter, satellite
 * droplets, cast-off streaks, drips, and the main pool — all wrapped in a
 * group with a feTurbulence/feDisplacementMap filter so the vector edges
 * read as ink soaked into paper rather than crisp shapes.
 */
export function Stain({ data, cardWidth, cardHeight }: StainProps) {
  const { placement, viewBox, roughen } = data
  const filterId = `stain-roughen-${data.seed}-${data.mode}`
  const ink = STAIN_COLOR[data.mode]

  const cx = (placement.xPct / 100) * cardWidth
  const cy = (placement.yPct / 100) * cardHeight
  const half = viewBox / 2
  const transform =
    `translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) ` +
    `rotate(${placement.rotateDeg.toFixed(1)}) ` +
    `scale(${placement.scale.toFixed(3)}) ` +
    `translate(${-half}, ${-half})`

  return (
    <>
      <defs>
        <filter
          id={filterId}
          x="-60%"
          y="-60%"
          width="220%"
          height="220%"
          filterUnits="objectBoundingBox"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency={`${roughen.baseFreqX} ${roughen.baseFreqY}`}
            numOctaves={roughen.numOctaves}
            seed={roughen.turbSeed}
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale={roughen.scale}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <g transform={transform} filter={`url(#${filterId})`} className="stain-layer" aria-hidden="true">
        <g fill={ink}>
          {data.fineSpatter.map((d, i) => (
            <circle key={`fine-${i}`} cx={d.cx} cy={d.cy} r={d.r} opacity={d.opacity} />
          ))}
          {data.satellites.map((d, i) => (
            <circle key={`sat-${i}`} cx={d.cx} cy={d.cy} r={d.r} opacity={d.opacity} />
          ))}
          {data.streaks.map((s, i) => (
            <path
              key={`streak-${i}`}
              d={s.path}
              opacity={s.opacity}
              transform={`translate(${s.x.toFixed(2)}, ${s.y.toFixed(2)}) rotate(${s.rotDeg.toFixed(1)})`}
            />
          ))}
          {data.drips.map((dr, i) => (
            <g key={`drip-${i}`} opacity={dr.opacity}>
              <path d={dr.path} />
              {dr.bead && <circle cx={dr.bead.cx} cy={dr.bead.cy} r={dr.bead.r} />}
            </g>
          ))}
          {/* secondary companion blots first, main pool last/on top so it
              stays the visually dominant blot where they're close together */}
          {data.pools
            .slice(1)
            .map((pool, i) => (
              <g key={`pool-${i}`}>
                <path d={pool.path} opacity={0.94} />
                <path
                  d={pool.path}
                  opacity={0.85}
                  transform={`translate(${pool.cx.toFixed(2)}, ${pool.cy.toFixed(2)}) scale(0.68) translate(${-pool.cx.toFixed(2)}, ${-pool.cy.toFixed(2)})`}
                />
              </g>
            ))}
          {data.pools[0] && (
            <g>
              <path d={data.pools[0].path} opacity={0.94} />
              {/* darker inner core, scaled down from the same center, for a
                  denser-toward-the-middle look rather than a flat wash */}
              <path
                d={data.pools[0].path}
                opacity={0.85}
                transform={`translate(${data.pools[0].cx.toFixed(2)}, ${data.pools[0].cy.toFixed(2)}) scale(0.68) translate(${-data.pools[0].cx.toFixed(2)}, ${-data.pools[0].cy.toFixed(2)})`}
              />
            </g>
          )}
        </g>
      </g>
    </>
  )
}
