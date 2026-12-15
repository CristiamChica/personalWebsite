import React from 'react'
import './PaperRow.css'
import { trackPaperClick } from '../utils/analytics'

// `location` labels the paper_click analytics event with where the row is shown
function PaperRow({ index, title, meta, status, href, location, size = 'lg' }) {
  return (
    <a className={`pr pr--${size}`} href={href} target="_blank" rel="noopener noreferrer"
      onClick={() => trackPaperClick(title, location, href)}>
      {index != null && (
        <span className={`pr-index pr-index--${size}`}>
          {String(index).padStart(2, '0')}
        </span>
      )}
      <div className="pr-body">
        <span className="pr-title">{title}</span>
        {meta && <span className="pr-meta">{meta}</span>}
      </div>
      {status && <span className="badge pr-status">{status}</span>}
    </a>
  )
}

export default PaperRow
