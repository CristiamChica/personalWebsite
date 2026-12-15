import React, { useEffect, useRef, useState } from 'react'
import { Tip, Legend } from '../diagrams/openaiMathAudit/ChartFrame.jsx'

// Width of an element, kept current with ResizeObserver. Starts at `initial` so the server render has a size.
function useWidth(initial) {
  const ref = useRef(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

const M = { top: 12, right: 92, bottom: 30, left: 44 }

/**
 * Line chart drawn at the container's real pixel width, so text stays legible on phones.
 * series: [{ id, label, color, dash?, points: [[x, y], ...] }], all sharing the same x values.
 * refs: horizontal reference lines [{ y, label }]. markers: draw a dot at every point.
 * annotate: optional { x, label } vertical marker.
 */
export function LineChart({ series, refs = [], xDomain, yDomain, xTicks, yTicks, xFormat, yFormat, xTitle,
  height = 280, markers = false, annotate, ariaLabel, tipTitle }) {
  const [ref, width] = useWidth(640)
  const [hover, setHover] = useState(null)
  const w = Math.max(width - M.left - M.right, 10)
  const h = height - M.top - M.bottom
  const sx = x => M.left + ((x - xDomain[0]) / (xDomain[1] - xDomain[0])) * w
  const sy = y => M.top + h - ((y - yDomain[0]) / (yDomain[1] - yDomain[0])) * h
  const xs = series[0]?.points.map(p => p[0]) ?? []

  const onMove = e => {
    if (!xs.length) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = xDomain[0] + ((e.clientX - box.left - M.left) / w) * (xDomain[1] - xDomain[0])
    let best = 0
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i
    setHover(best)
  }

  // Labels in the right margin: each line's name at its last value and each reference line's name.
  // Sorted by height and nudged apart so they never overlap.
  const ends = [
    ...series.filter(s => s.points.length).map(s => ({ key: s.id, text: s.label, y: sy(s.points.at(-1)[1]), cls: 'lc-end' })),
    ...refs.map(r => ({ key: r.label, text: r.label, y: sy(r.y), cls: 'lc-ref-label' }))
  ].sort((a, b) => a.y - b.y)
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14

  return (
    <div className="lc" ref={ref}>
      <Legend items={series.map(s => ({ label: s.label, color: s.color }))} />
      <div className="lc-plot">
        <svg width={width} height={height} role="img" aria-label={ariaLabel}
          onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          {yTicks.map(v => (
            <g key={v}>
              <line x1={M.left} x2={M.left + w} y1={sy(v)} y2={sy(v)} className="lc-grid" />
              <text x={M.left - 8} y={sy(v)} className="lc-tick" textAnchor="end" dominantBaseline="middle">{yFormat(v)}</text>
            </g>
          ))}
          {xTicks.map(v => (
            <text key={v} x={sx(v)} y={M.top + h + 18} className="lc-tick" textAnchor="middle">{xFormat(v)}</text>
          ))}
          {xTitle && <text x={M.left + w} y={M.top + h + 18} className="lc-tick" textAnchor="end" dx="56">{xTitle}</text>}
          <line x1={M.left} x2={M.left + w} y1={M.top + h} y2={M.top + h} className="lc-axis" />

          {refs.map(r => (
            <g key={r.label}>
              <line x1={M.left} x2={M.left + w} y1={sy(r.y)} y2={sy(r.y)} className="lc-ref" />
            </g>
          ))}

          {annotate && (
            <g>
              <line x1={sx(annotate.x)} x2={sx(annotate.x)} y1={M.top} y2={M.top + h} className="lc-annotate" />
              <text x={sx(annotate.x) + 6} y={M.top + 10} className="lc-ref-label">{annotate.label}</text>
            </g>
          )}

          {series.map(s => (
            <g key={s.id}>
              <polyline fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
                strokeDasharray={s.dash} points={s.points.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ')} />
              {markers && s.points.map(([x, y]) => (
                <circle key={x} cx={sx(x)} cy={sy(y)} r="4" fill={s.color} stroke="var(--surface-card)" strokeWidth="2" />
              ))}
            </g>
          ))}
          {ends.map(e => (
            <text key={e.key} x={M.left + w + 8} y={e.y} className={e.cls} dominantBaseline="middle">{e.text}</text>
          ))}

          {hover != null && (
            <g>
              <line x1={sx(xs[hover])} x2={sx(xs[hover])} y1={M.top} y2={M.top + h} className="lc-cross" />
              {series.map(s => (
                <circle key={s.id} cx={sx(xs[hover])} cy={sy(s.points[hover][1])} r="5" fill={s.color} stroke="var(--surface-card)" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
        {hover != null && (
          <Tip
            className={sx(xs[hover]) > width / 2 ? 'ch-tip--left' : ''}
            style={{ left: sx(xs[hover]) + (sx(xs[hover]) > width / 2 ? -12 : 12), top: M.top, transform: sx(xs[hover]) > width / 2 ? 'translateX(-100%)' : 'none' }}
            title={tipTitle(xs[hover])}
            rows={series.map(s => ({ label: s.label, value: yFormat(s.points[hover][1], true), color: s.color }))}
          />
        )}
      </div>
    </div>
  )
}
