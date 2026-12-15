// Logit Bertrand market from Calvano, Calzolari, Denicolò and Pastorello (2020),
// "Artificial Intelligence, Algorithmic Pricing, and Collusion", American Economic Review.
// n firms sell differentiated goods; consumers choose a firm or the outside good by logit.

export interface Market {
  /** quality index of each firm's product (a_i) */
  a: number
  /** quality index of the outside good (a_0) */
  a0: number
  /** horizontal differentiation; as mu -> 0 products become perfect substitutes */
  mu: number
  /** marginal cost */
  c: number
  /** number of firms */
  n: number
}

/** Calvano et al.'s baseline: a_i - c = 1, a_0 = 0, mu = 1/4, two firms. */
export const CALVANO: Market = { a: 2, a0: 0, mu: 0.25, c: 1, n: 2 }

/** Demand share of each firm given every firm's price (outside good excluded). */
export function shares(m: Market, prices: ArrayLike<number>): number[] {
  const u = Array.from(prices, p => (m.a - p) / m.mu)
  const u0 = m.a0 / m.mu
  const top = Math.max(u0, ...u) // subtract the max before exp for numerical stability
  const e = u.map(x => Math.exp(x - top))
  const denom = e.reduce((s, x) => s + x, 0) + Math.exp(u0 - top)
  return e.map(x => x / denom)
}

/** Profit of each firm: (p_i - c) * share_i. */
export function profits(m: Market, prices: ArrayLike<number>): number[] {
  return shares(m, prices).map((s, i) => (prices[i] - m.c) * s)
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let flo = f(lo)
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    const fm = f(mid)
    if ((flo <= 0) === (fm <= 0)) { lo = mid; flo = fm } else { hi = mid }
  }
  return (lo + hi) / 2
}

/**
 * Symmetric one-shot Nash price. First-order condition for firm i with share s:
 *   (p - c)(1 - s) = mu,  where at a symmetric profile s = 1 / (n + exp((a0 - a + p) / mu)).
 */
export function nashPrice(m: Market): number {
  const foc = (p: number) => (p - m.c) * (1 - 1 / (m.n + Math.exp((m.a0 - m.a + p) / m.mu))) - m.mu
  return bisect(foc, m.c, m.c + 20 * m.mu + Math.abs(m.a - m.c) + 1)
}

/**
 * Symmetric joint-profit-maximising (monopoly) price. First-order condition:
 *   (p - c)(1 - n s) = mu.
 */
export function monopolyPrice(m: Market): number {
  const foc = (p: number) => (p - m.c) * (1 - m.n / (m.n + Math.exp((m.a0 - m.a + p) / m.mu))) - m.mu
  return bisect(foc, m.c, m.c + 20 * m.mu + Math.abs(m.a - m.c) + 1)
}

/**
 * k evenly spaced prices from p_N - xi (p_M - p_N) to p_M + xi (p_M - p_N), as in Calvano et al.
 * (who use k = 15, xi = 0.1).
 */
export function priceGrid(m: Market, k = 15, xi = 0.1): number[] {
  const pN = nashPrice(m)
  const pM = monopolyPrice(m)
  const lo = pN - xi * (pM - pN)
  const hi = pM + xi * (pM - pN)
  return Array.from({ length: k }, (_, j) => lo + (j * (hi - lo)) / (k - 1))
}

/**
 * Profit gain Delta = (profit - Nash profit) / (monopoly profit - Nash profit):
 * 0 at the competitive outcome, 1 at full collusion.
 */
export function profitGain(m: Market, profit: number): number {
  const piN = profits(m, Array(m.n).fill(nashPrice(m)))[0]
  const piM = profits(m, Array(m.n).fill(monopolyPrice(m)))[0]
  return (profit - piN) / (piM - piN)
}
