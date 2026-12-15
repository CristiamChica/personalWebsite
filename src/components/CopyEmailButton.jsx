import React from 'react'

// Secondary contact action: copies the email address and confirms with a toast.
// Static markup; the behaviour lives in src/scripts/site.js ([data-copy-email]).
function CopyEmailButton({ source, className = '' }) {
  return (
    <button
      type="button"
      className={`btn btn--ghost btn--m btn--icon ${className}`}
      data-copy-email=""
      data-location={source}
      aria-label="Copy email address"
      title="Copy email address"
    >
      <svg className="copy-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
      </svg>
      <svg className="copy-icon-done" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" hidden>
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </button>
  )
}

export default CopyEmailButton
