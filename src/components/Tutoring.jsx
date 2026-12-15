import React from 'react'
import EmailLink from './EmailLink'
import './writing/Writing.css'

// Secondary page: tutoring moved off the home page, reachable from the footer
function Tutoring() {
  return (
    <div className="wr-page container">
      <header className="wr-header">
        <h1 className="wr-title">Math tutoring</h1>
        <p className="wr-intro">
          I tutor mathematics at the graduate level. I have a PhD in Mathematics from the University of
          Minnesota, where I was a teaching assistant from 2021 to 2024.
        </p>
        <p className="wr-intro">
          Email me with the course or topic and what you need help with.
        </p>
        <p style={{ marginTop: 'var(--space-7)' }}>
          <EmailLink source="tutoring_page" className="btn btn--primary btn--m">Email me</EmailLink>
        </p>
      </header>
    </div>
  )
}

export default Tutoring
