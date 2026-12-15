// Runs a simulation off the main thread so the page stays responsive during the ~1 s run.
// Messages in:  SimParams.  Messages out: { type: 'progress', done, trajectory } then { type: 'done', result }.
import { simulate, type SimParams, type TrajectoryPoint } from './qlearning.ts'

const PROGRESS_EVERY = 8 // blocks between progress messages

self.onmessage = (e: MessageEvent<Partial<SimParams>>) => {
  let blocks = 0
  const onProgress = (done: number, trajectory: TrajectoryPoint[]) => {
    if (++blocks % PROGRESS_EVERY === 0) postMessage({ type: 'progress', done, trajectory })
  }
  const result = simulate(e.data, undefined, onProgress)
  postMessage({ type: 'done', result })
}
