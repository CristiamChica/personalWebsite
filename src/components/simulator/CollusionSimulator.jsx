import React, { useEffect, useRef, useState } from 'react'
import { ChartFrame } from '../diagrams/openaiMathAudit/ChartFrame.jsx'
import { LineChart } from './LineChart.jsx'
import { DEFAULT_PARAMS, IMPULSE_PERIODS } from '../../sim/qlearning.ts'
import './CollusionSimulator.css'

// How long the firms keep experimenting: the softmax temperature decays by `decay` each period
export const EXPLORATION = {
  short: { label: 'Short', decay: 0.99997, steps: 700_000 },
  standard: { label: 'Standard', decay: 0.99999, steps: 2_000_000 },
  long: { label: 'Long', decay: 0.999995, steps: 4_000_000 }
}

// Seed 10 is a typical run (profit gain 0.91 against a 10-seed mean of 0.90) that shows punishment and a return
export const DEFAULT_CONTROLS = { alpha: DEFAULT_PARAMS.alpha, delta: DEFAULT_PARAMS.delta, explore: 'standard', seed: 10 }

export const toParams = c => ({ alpha: c.alpha, delta: c.delta, seed: c.seed, decay: EXPLORATION[c.explore].decay, steps: EXPLORATION[c.explore].steps })

const FIRMS = [
  { id: 'f1', label: 'Firm 1', color: 'var(--midori-600)' },
  { id: 'f2', label: 'Firm 2', color: 'var(--sienna-400)', dash: '6 4' }
]

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// Read controls from the URL (?alpha=0.15&delta=0.95&explore=standard&seed=1); fall back to defaults
function controlsFromUrl() {
  const q = new URLSearchParams(window.location.search)
  const num = (key, lo, hi, fallback) => {
    const v = Number(q.get(key))
    return q.has(key) && Number.isFinite(v) ? clamp(v, lo, hi) : fallback
  }
  return {
    alpha: num('alpha', 0.01, 0.5, DEFAULT_CONTROLS.alpha),
    delta: num('delta', 0, 0.99, DEFAULT_CONTROLS.delta),
    explore: EXPLORATION[q.get('explore')] ? q.get('explore') : DEFAULT_CONTROLS.explore,
    seed: Math.round(num('seed', 1, 999_999, DEFAULT_CONTROLS.seed))
  }
}

const sameControls = (a, b) => a.alpha === b.alpha && a.delta === b.delta && a.explore === b.explore && a.seed === b.seed
const fmtPrice = v => v.toFixed(2)
const fmtPeriods = v => (v === 0 ? '0' : v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : `${Math.round(v / 1e3)}K`)

function Slider({ id, label, hint, value, min, max, step, onChange, format }) {
  return (
    <div className="sim-control">
      <label htmlFor={id} className="sim-label">
        <span>{label}</span>
        <output htmlFor={id} className="sim-value">{format(value)}</output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))} />
      <span className="sim-hint">{hint}</span>
    </div>
  )
}

function CollusionSimulator({ initial }) {
  const [controls, setControls] = useState(DEFAULT_CONTROLS)
  const [result, setResult] = useState(initial)
  const [live, setLive] = useState(null) // trajectory while a run is in progress
  const [running, setRunning] = useState(false)
  const [copied, setCopied] = useState(false)
  const worker = useRef(null)
  const ranFor = useRef(DEFAULT_CONTROLS)

  const run = c => {
    worker.current?.terminate()
    const w = new Worker(new URL('../../sim/worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    setRunning(true)
    setLive([])
    w.onmessage = e => {
      if (e.data.type === 'progress') setLive(e.data.trajectory)
      else {
        setResult(e.data.result)
        setLive(null)
        setRunning(false)
        w.terminate()
      }
    }
    w.postMessage(toParams(c))
    ranFor.current = c
    const q = new URLSearchParams({ alpha: c.alpha, delta: c.delta, explore: c.explore, seed: c.seed })
    window.history.replaceState(null, '', sameControls(c, DEFAULT_CONTROLS) ? window.location.pathname : `?${q}`)
  }

  // A shared link reproduces its run on load
  useEffect(() => {
    const c = controlsFromUrl()
    setControls(c)
    if (!sameControls(c, DEFAULT_CONTROLS)) run(c)
    return () => worker.current?.terminate()
  }, [])

  const set = key => value => setControls(c => ({ ...c, [key]: value }))
  const stale = !sameControls(controls, ranFor.current)

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href) } catch { /* clipboard blocked */ }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const r = result
  const steps = r.params.steps
  const traj = live ?? r.trajectory
  const yDomain = [r.grid[0], r.grid.at(-1)]
  const yTicks = [1.4, 1.6, 1.8, 2.0].filter(v => v >= yDomain[0] && v <= yDomain[1])
  const refs = [
    { y: r.monopolyPrice, label: 'Monopoly' },
    { y: r.nashPrice, label: 'Competitive' }
  ]
  const gainPct = Math.round(r.gain * 100)
  const punished = r.impulse[2][1] < r.impulse[0][1]

  return (
    <div className="sim">
      <div className="sim-controls" aria-label="Simulation settings">
        <Slider id="sim-alpha" label="Learning rate (α)" value={controls.alpha} min={0.02} max={0.3} step={0.01}
          format={v => v.toFixed(2)} onChange={set('alpha')} hint="How much each new profit moves a firm's estimates." />
        <Slider id="sim-delta" label="Patience (δ)" value={controls.delta} min={0} max={0.99} step={0.01}
          format={v => v.toFixed(2)} onChange={set('delta')} hint="How much a firm values future profit against profit today." />
        <div className="sim-control">
          <span className="sim-label" id="sim-explore-label"><span>Exploration</span></span>
          <div className="sim-segment" role="radiogroup" aria-labelledby="sim-explore-label">
            {Object.entries(EXPLORATION).map(([key, e]) => (
              <button key={key} type="button" role="radio" aria-checked={controls.explore === key}
                className={`tag sim-seg${controls.explore === key ? ' sim-seg--on' : ''}`}
                onClick={() => set('explore')(key)}>{e.label}</button>
            ))}
          </div>
          <span className="sim-hint">How long firms try random prices before settling ({fmtPeriods(EXPLORATION[controls.explore].steps)} periods).</span>
        </div>
        <div className="sim-control">
          <label htmlFor="sim-seed" className="sim-label"><span>Seed</span></label>
          <div className="sim-seed">
            <input id="sim-seed" type="number" min={1} max={999999} value={controls.seed}
              onChange={e => set('seed')(clamp(Math.round(Number(e.target.value)) || 1, 1, 999_999))} />
            <button type="button" className="btn btn--ghost btn--m" onClick={() => set('seed')(1 + Math.floor(Math.random() * 999_999))}>New seed</button>
          </div>
          <span className="sim-hint">Same settings and seed, same run.</span>
        </div>
        <div className="sim-actions">
          <button type="button" className="btn btn--primary btn--m" onClick={() => run(controls)} disabled={running}>
            {running ? 'Running…' : stale ? 'Run with these settings' : 'Run again'}
          </button>
          <button type="button" className="btn btn--ghost btn--m" onClick={copyLink} disabled={running}>
            {copied ? 'Link copied' : 'Copy link to this run'}
          </button>
          <button type="button" className="btn btn--ghost btn--m" onClick={() => setControls(DEFAULT_CONTROLS)}>Reset</button>
        </div>
      </div>

      <div className="sim-results" aria-live="polite">
        <div className="sim-headline">
          {running
            ? <p className="sim-big">Learning…</p>
            : <p className="sim-big">{gainPct}%</p>}
          <p className="sim-big-note">
            {running
              ? `${fmtPeriods(traj.at(-1)?.t ?? 0)} of ${fmtPeriods(steps)} periods`
              : <>of the way from competitive to monopoly profits{!r.converged && ' (strategies were still changing at the end)'}</>}
          </p>
        </div>

        <ChartFrame
          id="sim-prices"
          title="Prices while the firms learn"
          note={`Average price of each firm over blocks of ${fmtPeriods(Math.floor(steps / r.params.points))} periods. Early on they try prices at random; as exploration fades, they settle. Dotted lines: the competitive price (${fmtPrice(r.nashPrice)}) and the monopoly price (${fmtPrice(r.monopolyPrice)}).`}
          source="this simulation, run in your browser"
          table={{
            columns: [
              { key: 't', label: 'Period', numeric: true, format: v => v.toLocaleString('en-US') },
              { key: 'p1', label: 'Firm 1 price', numeric: true, format: fmtPrice },
              { key: 'p2', label: 'Firm 2 price', numeric: true, format: fmtPrice }
            ],
            rows: r.trajectory.filter((_, i, a) => i % 40 === 39 || i === a.length - 1).map(p => ({ t: p.t, p1: p.p[0], p2: p.p[1] }))
          }}
        >
          <LineChart
            series={FIRMS.map((f, i) => ({ ...f, points: traj.map(p => [p.t, p.p[i]]) }))}
            refs={refs}
            xDomain={[0, steps]}
            yDomain={yDomain}
            xTicks={[0, steps / 4, steps / 2, (3 * steps) / 4, steps]}
            yTicks={yTicks}
            xFormat={fmtPeriods}
            yFormat={fmtPrice}
            tipTitle={t => `Periods up to ${t.toLocaleString('en-US')}`}
            ariaLabel="Line chart of both firms' average prices over the simulation, with the competitive and monopoly prices marked"
          />
        </ChartFrame>

        {!running && (
          <ChartFrame
            id="sim-impulse"
            title="What happens if Firm 1 undercuts"
            note={`After learning, we force Firm 1 to cut its price for one period. ${!punished
              ? 'In this run Firm 2 does not cut its price in response; try another seed.'
              : r.impulseReturns
                ? 'Firm 2 cuts its own price the next period, and then both go back to their earlier prices. The threat of that response is what keeps prices high.'
                : 'Firm 2 cuts its own price the next period. In this run they don’t go back to their earlier prices within 12 periods: the cut pushes them into a different pattern.'}`}
            source="this simulation, run in your browser"
            table={{
              columns: [
                { key: 't', label: 'Period', numeric: true },
                { key: 'p1', label: 'Firm 1 price', numeric: true, format: fmtPrice },
                { key: 'p2', label: 'Firm 2 price', numeric: true, format: fmtPrice }
              ],
              rows: r.impulse.map(([p1, p2], t) => ({ t, p1, p2 }))
            }}
          >
            <LineChart
              series={FIRMS.map((f, i) => ({ ...f, points: r.impulse.map((p, t) => [t, p[i]]) }))}
              refs={refs}
              xDomain={[0, IMPULSE_PERIODS]}
              yDomain={yDomain}
              xTicks={Array.from({ length: IMPULSE_PERIODS / 2 + 1 }, (_, i) => i * 2)}
              yTicks={yTicks}
              xFormat={v => String(v)}
              xTitle="period"
              yFormat={fmtPrice}
              markers
              height={240}
              annotate={{ x: 1, label: 'Firm 1 cuts' }}
              tipTitle={t => (t === 0 ? 'Before the cut' : t === 1 ? 'Period 1: Firm 1 cuts' : `Period ${t}`)}
              ariaLabel="Line chart of both firms' prices for twelve periods after Firm 1 is forced to cut its price once"
            />
          </ChartFrame>
        )}
      </div>
    </div>
  )
}

export default CollusionSimulator
