import { describe, it, expect, beforeAll } from 'vitest'
import { makeRng } from './rng.ts'
import { CALVANO, nashPrice, monopolyPrice, priceGrid, profits, profitGain } from './bertrand.ts'
import { simulate, type SimResult } from './qlearning.ts'

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1)

describe('random numbers', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = makeRng(42), b = makeRng(42)
    for (let i = 0; i < 1000; i++) expect(a()).toBe(b())
  })

  it('gives different sequences for different seeds', () => {
    const a = makeRng(1), b = makeRng(2)
    const same = Array.from({ length: 100 }, () => a() === b()).filter(Boolean).length
    expect(same).toBe(0)
  })

  it('is uniform on [0, 1)', () => {
    const r = makeRng(7)
    const xs = Array.from({ length: 200_000 }, () => r())
    expect(xs.reduce((m, x) => Math.min(m, x), 1)).toBeGreaterThanOrEqual(0)
    expect(xs.reduce((m, x) => Math.max(m, x), 0)).toBeLessThan(1)
    expect(mean(xs)).toBeCloseTo(0.5, 2)
    // each tenth of the interval gets about a tenth of the draws
    const bins = Array(10).fill(0)
    for (const x of xs) bins[Math.floor(x * 10)]++
    for (const b of bins) expect(Math.abs(b / xs.length - 0.1)).toBeLessThan(0.005)
  })
})

describe('logit Bertrand market (Calvano et al. 2020 baseline)', () => {
  const pN = nashPrice(CALVANO)
  const pM = monopolyPrice(CALVANO)

  it('matches the Nash and monopoly prices Calvano et al. report (1.473 and 1.925)', () => {
    expect(pN).toBeCloseTo(1.4729, 3)
    expect(pM).toBeCloseTo(1.9250, 3)
  })

  it('has a Nash price that is a best response to itself', () => {
    const profitAt = (p: number) => profits(CALVANO, [p, pN])[0]
    for (let p = 1; p < 3; p += 0.001) expect(profitAt(p)).toBeLessThanOrEqual(profitAt(pN) + 1e-12)
  })

  it('has a monopoly price that maximises joint profit among symmetric prices', () => {
    const joint = (p: number) => profits(CALVANO, [p, p]).reduce((s, x) => s + x, 0)
    for (let p = 1; p < 3; p += 0.001) expect(joint(p)).toBeLessThanOrEqual(joint(pM) + 1e-12)
  })

  it('builds a 15-point grid from 10% below Nash to 10% above monopoly', () => {
    const grid = priceGrid(CALVANO, 15, 0.1)
    expect(grid).toHaveLength(15)
    expect(grid[0]).toBeCloseTo(pN - 0.1 * (pM - pN), 10)
    expect(grid[14]).toBeCloseTo(pM + 0.1 * (pM - pN), 10)
  })

  it('scores Nash profit as 0 and monopoly profit as 1', () => {
    expect(profitGain(CALVANO, profits(CALVANO, [pN, pN])[0])).toBeCloseTo(0, 10)
    expect(profitGain(CALVANO, profits(CALVANO, [pM, pM])[0])).toBeCloseTo(1, 10)
  })
})

describe('Q-learning simulation', () => {
  it('reproduces a run exactly from its seed', () => {
    const quick = { steps: 200_000, decay: 0.9999, points: 20 }
    const a = simulate({ ...quick, seed: 3 })
    const b = simulate({ ...quick, seed: 3 })
    const c = simulate({ ...quick, seed: 4 })
    expect(b.trajectory).toEqual(a.trajectory)
    expect(b.gain).toBe(a.gain)
    expect(c.trajectory).not.toEqual(a.trajectory)
  })

  // Calvano et al.'s baseline: alpha = 0.15, delta = 0.95, 15 prices. They report an average
  // profit gain of about 0.85, convergence in every session, and punishment of deviations.
  describe('at the Calvano et al. baseline (10 seeds)', () => {
    let runs: SimResult[]
    beforeAll(() => { runs = SEEDS.map(seed => simulate({ seed, points: 20 })) })

    it('converges in every run', () => {
      for (const r of runs) expect(r.converged).toBe(true)
    })

    it('learns prices above the competitive (Nash) price in every run', () => {
      for (const r of runs) for (const [p1, p2] of r.cycle) {
        expect(p1).toBeGreaterThan(r.nashPrice)
        expect(p2).toBeGreaterThan(r.nashPrice)
      }
    })

    it('earns an average profit gain in the range Calvano et al. report (0.7 to 1)', () => {
      const g = mean(runs.map(r => r.gain))
      expect(g).toBeGreaterThan(0.7)
      expect(g).toBeLessThanOrEqual(1)
    })

    it('punishes a price cut: the rival lowers its price the period after a deviation in most runs', () => {
      const punished = runs.filter(r => r.impulse[2][1] < r.impulse[0][1]).length
      expect(punished).toBeGreaterThanOrEqual(7)
    })
  })

  it('colludes more when firms value the future more (delta 0.95 vs 0)', () => {
    const gain = (delta: number) => mean(SEEDS.map(seed => simulate({ seed, delta, points: 20 }).gain))
    expect(gain(0.95)).toBeGreaterThan(gain(0) + 0.3)
  })
})
