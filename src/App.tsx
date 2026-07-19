import { useEffect, useRef, useState } from 'react'
import { Card } from './components/Card'
import { CARD_SIZES, type CardSizeId } from './lib/cardSizes'
import { downloadCardPng, downloadCardSvg } from './lib/exportSvg'
import type { StainMode } from './lib/spatter'
import { randomSeed } from './lib/rng'

const STORAGE_KEY = 'goal-oriented-rewards:v1'

interface PersistedState {
  player: string
  goal: string
  reward: string
  seed: number
  mode: StainMode
  sizeId: CardSizeId
}

function loadPersisted(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Partial<PersistedState>) : {}
  } catch {
    return {}
  }
}

export default function App() {
  const initial = loadPersisted()
  const [player, setPlayer] = useState(initial.player ?? '')
  const [goal, setGoal] = useState(initial.goal ?? 'Recover the silver reliquary from the ruined chapel.')
  const [reward, setReward] = useState(initial.reward ?? '200gp and the favor of House Krezkov.')
  const [seed, setSeed] = useState(initial.seed ?? randomSeed())
  const [mode, setMode] = useState<StainMode>(initial.mode ?? 'blood')
  const [sizeId, setSizeId] = useState<CardSizeId>(initial.sizeId ?? 'tarot')
  const [exporting, setExporting] = useState(false)

  const svgRef = useRef<SVGSVGElement>(null)
  const size = CARD_SIZES[sizeId]

  useEffect(() => {
    const state: PersistedState = { player, goal, reward, seed, mode, sizeId }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // storage unavailable (private browsing etc.) — not fatal
    }
  }, [player, goal, reward, seed, mode, sizeId])

  function handleReroll() {
    setSeed(randomSeed())
  }

  function handleReset() {
    setPlayer('')
    setGoal('')
    setReward('')
    setSeed(randomSeed())
  }

  function handlePrint() {
    window.print()
  }

  async function handleDownloadPng() {
    if (!svgRef.current || exporting) return
    setExporting(true)
    try {
      await downloadCardPng(svgRef.current, {
        wmm: size.wmm,
        hmm: size.hmm,
        dpi: 300,
        filename: 'goal-oriented-rewards-card.png',
      })
    } catch (err) {
      console.error(err)
      window.alert('PNG export failed. Your browser may not support rasterizing this SVG — try Download SVG instead.')
    } finally {
      setExporting(false)
    }
  }

  function handleDownloadSvg() {
    if (!svgRef.current) return
    downloadCardSvg(svgRef.current, 'goal-oriented-rewards-card.svg')
  }

  return (
    <div className="bcf-app">
      <style>{`
        @media print {
          @page { size: ${size.wmm}mm ${size.hmm}mm; margin: 0; }
          .barovia-card { width: ${size.wmm}mm !important; height: ${size.hmm}mm !important; }
        }
      `}</style>

      <header className="bcf-title">
        <h1>Goal Oriented Rewards</h1>
        <p>Every quest leaves a mark.</p>
        <p className="bcf-credit">
          Inspired by Matt Colville's{' '}
          <a href="https://www.youtube.com/watch?v=zwpQwCWdhL8" target="_blank" rel="noopener noreferrer">
            “Toward Better Rewards”
          </a>
        </p>
      </header>

      <div className="bcf-layout">
        <section className="bcf-panel" aria-label="Card controls">
          <div className="bcf-field">
            <label htmlFor="player-input">Player</label>
            <input
              id="player-input"
              type="text"
              value={player}
              onChange={(e) => setPlayer(e.target.value)}
              placeholder="Unknown Wanderer"
            />
          </div>

          <div className="bcf-field">
            <label htmlFor="goal-input">Goal</label>
            <textarea
              id="goal-input"
              rows={3}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Recover what was lost…"
            />
          </div>

          <div className="bcf-field">
            <label htmlFor="reward-input">Reward</label>
            <textarea
              id="reward-input"
              rows={3}
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              placeholder="A boon, fairly earned…"
            />
          </div>

          <button type="button" className="bcf-reset" onClick={handleReset}>
            Reset fields
          </button>

          <div className="bcf-field">
            <label id="mode-label">Stain</label>
            <div className="bcf-toggle-group" role="group" aria-labelledby="mode-label">
              <button
                type="button"
                aria-pressed={mode === 'blood'}
                onClick={() => setMode('blood')}
              >
                Blood
              </button>
              <button
                type="button"
                aria-pressed={mode === 'wine'}
                onClick={() => setMode('wine')}
              >
                Wine
              </button>
            </div>
            <button type="button" onClick={handleReroll}>
              Reroll stain
            </button>
          </div>

          <div className="bcf-field">
            <label htmlFor="size-select">Card size</label>
            <select
              id="size-select"
              value={sizeId}
              onChange={(e) => setSizeId(e.target.value as CardSizeId)}
            >
              {Object.values(CARD_SIZES).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bcf-export-group">
            <button type="button" className="bcf-primary" onClick={handlePrint}>
              Print / Save as PDF
            </button>
            <button type="button" onClick={handleDownloadPng} disabled={exporting}>
              {exporting ? 'Rendering…' : 'Download PNG'}
            </button>
            <button type="button" onClick={handleDownloadSvg}>
              Download SVG
            </button>
            <p className="bcf-hint">
              Print uses your browser's native Print dialog, sized exactly to the card —
              choose "Save as PDF" as the destination for a print-ready file.
            </p>
          </div>
        </section>

        <div className="bcf-stage">
          <div className="bcf-card-shadow">
            <Card ref={svgRef} player={player} goal={goal} reward={reward} seed={seed} mode={mode} size={size} />
          </div>
          <p className="bcf-seed-note">No two stains are ever quite the same.</p>
        </div>
      </div>
    </div>
  )
}
