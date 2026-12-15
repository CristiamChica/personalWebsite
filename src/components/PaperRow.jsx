import React from 'react'
import './PaperRow.css'

// `location` labels the paper_click analytics event with where the row is shown (see src/scripts/site.js)
function PaperRow({ index, title, meta, status, href, location, size = 'lg' }) {
  return (
    <a className={`pr pr--${size}`} href={href} target="_blank" rel="noopener noreferrer"
      data-track="paper_click" data-paper-title={title} data-location={location}>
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
