// Seeded pseudo-random numbers, so any simulation run can be reproduced from its seed.
// sfc32 (Small Fast Chaotic, from PractRand) seeded through splitmix32. Both work on 32-bit
// integers, which JavaScript handles exactly with Math.imul and >>> 0.

export type Rng = () => number

function splitmix32(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x9e3779b9) >>> 0
    let z = s
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0
    return (z ^ (z >>> 16)) >>> 0
  }
}

/** Uniform numbers in [0, 1). The same seed always gives the same sequence. */
export function makeRng(seed: number): Rng {
  const init = splitmix32(seed)
  let a = init(), b = init(), c = init(), d = init()
  const next = () => {
    const t = (((a + b) >>> 0) + d) >>> 0
    d = (d + 1) >>> 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) >>> 0
    c = ((c << 21) | (c >>> 11)) >>> 0
    c = (c + t) >>> 0
    return t / 4294967296
  }
  // Discard the first outputs, as recommended for sfc32
  for (let i = 0; i < 12; i++) next()
  return next
}
