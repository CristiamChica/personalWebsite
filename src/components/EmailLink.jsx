import React from 'react'
import { EMAIL_DISPLAY } from '../utils/email.js'

// mailto link rendered without the address: src/scripts/site.js fills in the href in the browser,
// so the static HTML never contains a plain address. Clicks are tracked as contact_email.
// Children default to the obfuscated display text ("name at gmail dot com").
function EmailLink({ source, className, children, ...rest }) {
  return (
    <a href="#" className={className} data-email="" data-location={source} {...rest}>
      {children ?? EMAIL_DISPLAY}
    </a>
  )
}

export default EmailLink
