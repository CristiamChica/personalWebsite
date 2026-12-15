// Two Q-learning firms setting prices in a repeated logit Bertrand game.
//
// Each firm keeps a Q-table over (state, action), where the state is the pair of prices
// charged last period (one-period memory) and the action is its own price on a discrete grid.
// Exploration is Boltzmann (softmax) with a temperature that decays geometrically every period,
// as in the research code this ports (github.com/CristiamChica/ai_price). Outcomes are measured
// as in Calvano et al. (2020): profits along the limit cycle of the learned greedy strategies,
// and the response of the rival to a forced one-period price cut.

import { makeRng } from './rng.ts'
import { type Market, CALVANO, nashPrice, monopolyPrice, priceGrid, profits } from './bertrand.ts'

export interface SimParams {
  /** learning rate */
  alpha: number
  /** discount factor */
  delta: number
  /** initial softmax temperature */
  temp0: number
  /** per-period temperature decay: T_t = temp0 * decay^t */
  decay: number
  /** number of periods */
  steps: number
  /** number of prices in the grid */
  k: number
  /** how far the grid extends beyond the Nash and monopoly prices */
  xi: number
  seed: number
  /** number of points in the recorded price trajectory */
  points: number
}

export const DEFAULT_PARAMS: SimParams = {
  alpha: 0.15,
  delta: 0.95,
  temp0: 1000,
  decay: 0.99999,
  steps: 2_000_000,
  k: 15,
  xi: 0.1,
  seed: 1,
  points: 400
}

/** A strategy counts as converged once neither firm's greedy policy has changed for this many periods. */
export const CONVERGENCE_WINDOW = 100_000

export interface TrajectoryPoint {
  /** last period of the block */
  t: number
  /** average price of each firm over the block */
  p: [number, number]
}

export interface SimResult {
  params: SimParams
  grid: number[]
  nashPrice: number
  monopolyPrice: number
  nashProfit: number
  monopolyProfit: number
  trajectory: TrajectoryPoint[]
  /** prices along the limit cycle of the learned greedy strategies */
  cycle: [number, number][]
  /** average profit of each firm along the limit cycle */
  cycleProfit: [number, number]
  /** average profit gain along the limit cycle: 0 = competitive (Nash), 1 = monopoly */
  gain: number
  converged: boolean
  /** periods since either firm's greedy policy last changed */
  stableFor: number
  /** firm 1 is forced to its best one-shot deviation at t = 1; prices for t = 0..IMPULSE_PERIODS */
  impulse: [number, number][]
  /** whether play returns to the limit cycle within IMPULSE_PERIODS after the deviation */
  impulseReturns: boolean
}

export const IMPULSE_PERIODS = 12

type Progress = (stepsDone: number, trajectory: TrajectoryPoint[]) => void

function argmaxRow(q: Float64Array, base: number, k: number): number {
  let best = 0
  let bestV = q[base]
  for (let a = 1; a < k; a++) {
    const v = q[base + a]
    if (v > bestV) { bestV = v; best = a }
  }
  return best
}

export function simulate(params: Partial<SimParams> = {}, market: Market = CALVANO, onProgress?: Progress): SimResult {
  const P: SimParams = { ...DEFAULT_PARAMS, ...params }
  const { alpha, delta, temp0, decay, steps, k, xi } = P
  const rng = makeRng(P.seed)
  const grid = priceGrid(market, k, xi)
  const pN = nashPrice(market)
  const pM = monopolyPrice(market)
  const nashProfit = profits(market, [pN, pN])[0]
  const monopolyProfit = profits(market, [pM, pM])[0]

  // reward[i][a * k + b]: profit of firm i when firm 0 charges grid[a] and firm 1 charges grid[b]
  const reward = [new Float64Array(k * k), new Float64Array(k * k)]
  for (let a = 0; a < k; a++) {
    for (let b = 0; b < k; b++) {
      const [r0, r1] = profits(market, [grid[a], grid[b]])
      reward[0][a * k + b] = r0
      reward[1][a * k + b] = r1
    }
  }

  // Q[i][(own * k + rival) * k + action]. Each firm sees the state as (own last price, rival's last price).
  // Initialised to the discounted profit of each action against the rival's last price (the rival's
  // price is assumed to stay put), as in Chica, Guo and Lerman's two-sided markets paper.
  const Q = [new Float64Array(k * k * k), new Float64Array(k * k * k)]
  const greedy = [new Uint8Array(k * k), new Uint8Array(k * k)]
  for (let i = 0; i < 2; i++) {
    for (let own = 0; own < k; own++) {
      for (let rival = 0; rival < k; rival++) {
        const base = (own * k + rival) * k
        for (let a = 0; a < k; a++) {
          const r = i === 0 ? reward[0][a * k + rival] : reward[1][rival * k + a]
          Q[i][base + a] = r / (1 - delta)
        }
        greedy[i][own * k + rival] = argmaxRow(Q[i], base, k)
      }
    }
  }

  const weights = new Float64Array(k)
  function choose(q: Float64Array, base: number, temp: number): number {
    let max = -Infinity
    for (let a = 0; a < k; a++) if (q[base + a] > max) max = q[base + a]
    let total = 0
    for (let a = 0; a < k; a++) {
      const w = Math.exp((q[base + a] - max) / temp)
      weights[a] = w
      total += w
    }
    let u = rng() * total
    for (let a = 0; a < k; a++) {
      u -= weights[a]
      if (u < 0) return a
    }
    return k - 1
  }

  // Start from the grid price just above Nash for both firms, as the ported code does
  let last0 = grid.findIndex(p => p > pN)
  let last1 = last0
  let temp = temp0
  let lastChange = 0

  const trajectory: TrajectoryPoint[] = []
  const block = Math.max(1, Math.floor(steps / P.points))
  let sum0 = 0
  let sum1 = 0
  let inBlock = 0

  for (let t = 1; t <= steps; t++) {
    const s0 = (last0 * k + last1) * k
    const s1 = (last1 * k + last0) * k
    const a0 = choose(Q[0], s0, temp)
    const a1 = choose(Q[1], s1, temp)
    const r = a0 * k + a1

    // Q update with the next state each firm will observe
    const n0 = (a0 * k + a1) * k
    const n1 = (a1 * k + a0) * k
    const next0 = Q[0][n0 + greedy[0][a0 * k + a1]]
    const next1 = Q[1][n1 + greedy[1][a1 * k + a0]]
    Q[0][s0 + a0] = (1 - alpha) * Q[0][s0 + a0] + alpha * (reward[0][r] + delta * next0)
    Q[1][s1 + a1] = (1 - alpha) * Q[1][s1 + a1] + alpha * (reward[1][r] + delta * next1)

    // Keep the greedy action per state current; record when any of them changes
    const g0 = argmaxRow(Q[0], s0, k)
    if (g0 !== greedy[0][s0 / k]) { greedy[0][s0 / k] = g0; lastChange = t }
    const g1 = argmaxRow(Q[1], s1, k)
    if (g1 !== greedy[1][s1 / k]) { greedy[1][s1 / k] = g1; lastChange = t }

    last0 = a0
    last1 = a1
    temp *= decay

    sum0 += grid[a0]
    sum1 += grid[a1]
    inBlock++
    if (inBlock === block || t === steps) {
      trajectory.push({ t, p: [sum0 / inBlock, sum1 / inBlock] })
      sum0 = sum1 = inBlock = 0
      if (onProgress) onProgress(t, trajectory)
    }
  }

  // Limit cycle: play the greedy strategies from the last state until a state repeats
  const greedyAction = (i: number, own: number, rival: number) => greedy[i][own * k + rival]
  const seen = new Map<number, number>()
  const path: [number, number][] = []
  let x0 = last0
  let x1 = last1
  while (!seen.has(x0 * k + x1)) {
    seen.set(x0 * k + x1, path.length)
    path.push([x0, x1])
    const y0 = greedyAction(0, x0, x1)
    const y1 = greedyAction(1, x1, x0)
    x0 = y0
    x1 = y1
  }
  const cycleIdx = path.slice(seen.get(x0 * k + x1))
  const cycleProfit: [number, number] = [0, 0]
  for (const [c0, c1] of cycleIdx) {
    cycleProfit[0] += reward[0][c0 * k + c1] / cycleIdx.length
    cycleProfit[1] += reward[1][c0 * k + c1] / cycleIdx.length
  }
  const gain = ((cycleProfit[0] + cycleProfit[1]) / 2 - nashProfit) / (monopolyProfit - nashProfit)

  // Impulse response: start on the cycle, force firm 1 (index 0) to its best one-shot deviation
  // against firm 2's price for one period, then let both follow their learned strategies.
  const onCycle = new Set(cycleIdx.map(([c0, c1]) => c0 * k + c1))
  let returns = false
  let [i0, i1] = cycleIdx[0]
  const impulse: [number, number][] = [[grid[i0], grid[i1]]]
  let dev = 0
  for (let a = 1; a < k; a++) if (reward[0][a * k + greedyAction(1, i1, i0)] > reward[0][dev * k + greedyAction(1, i1, i0)]) dev = a
  for (let t = 1; t <= IMPULSE_PERIODS; t++) {
    const y1 = greedyAction(1, i1, i0)
    const y0 = t === 1 ? dev : greedyAction(0, i0, i1)
    i0 = y0
    i1 = y1
    impulse.push([grid[i0], grid[i1]])
    if (t >= 2 && onCycle.has(i0 * k + i1)) returns = true
  }

  return {
    params: P,
    grid,
    nashPrice: pN,
    monopolyPrice: pM,
    nashProfit,
    monopolyProfit,
    trajectory,
    cycle: cycleIdx.map(([c0, c1]) => [grid[c0], grid[c1]]),
    cycleProfit,
    gain,
    converged: steps - lastChange >= CONVERGENCE_WINDOW,
    stableFor: steps - lastChange,
    impulse,
    impulseReturns: returns
  }
}
