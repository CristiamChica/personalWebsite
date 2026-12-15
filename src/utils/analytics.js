// Google Analytics 4 utilities with privacy enhancements
export const GA_MEASUREMENT_ID = 'G-LT5TPRJM00';

// Cache DOM/storage checks for better performance
let _cachedDNTState = null;
let _cachedConsentState = null;

// Check if user has Do Not Track enabled (cached)
const isDoNotTrackEnabled = () => {
  if (_cachedDNTState !== null) return _cachedDNTState;

  try {
    _cachedDNTState = navigator.doNotTrack === '1' ||
                      navigator.doNotTrack === 'yes' ||
                      navigator.msDoNotTrack === '1' ||
                      window.doNotTrack === '1';
    return _cachedDNTState;
  } catch (error) {
    console.warn('Error checking DNT status:', error);
    return false; // Fallback to allowing analytics if DNT check fails
  }
};

// Check if user has given consent for analytics (cached with invalidation)
export const hasAnalyticsConsent = () => {
  try {
    return localStorage.getItem('cookie-consent') === 'accepted' &&
           localStorage.getItem('ga-opt-out') !== 'true';
  } catch (error) {
    console.warn('Error checking consent status:', error);
    return false;
  }
};

// Enhanced analytics disable check with error handling
const shouldDisableAnalytics = () => {
  try {
    return isDoNotTrackEnabled() ||
           localStorage.getItem('ga-opt-out') === 'true' ||
           localStorage.getItem('cookie-consent') !== 'accepted' ||
           window['ga-disable-' + GA_MEASUREMENT_ID] === true;
  } catch (error) {
    console.warn('Error checking analytics disable status:', error);
    return true; // Fail safe - disable analytics if we can't determine status
  }
};

// Inject GA script dynamically and return a Promise that resolves when ready
const loadGAScript = () => {
  return new Promise((resolve) => {
    if (document.getElementById('ga-script')) {
      resolve();
      return;
    }

    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag('js', new Date());

    const script = document.createElement('script');
    script.id = 'ga-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    script.onload = resolve;
    script.onerror = resolve; // Resolve anyway so we don't block on ad-blocker
    document.head.appendChild(script);
  });
};

// Initialize Google Analytics with enhanced error handling
export const initGA = async () => {
  if (shouldDisableAnalytics()) return;

  try {
    await loadGAScript();

    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('config', GA_MEASUREMENT_ID, {
        page_title: document.title,
        page_location: window.location.href,
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        send_page_view: false, // We'll handle page views manually for better control
      });
    }
  } catch (error) {
    console.error('Error initializing Google Analytics:', error);
  }
};

// Optimized page view tracking with throttling
let _lastPageView = null;
export const trackPageView = (page_title, page_location) => {
  if (shouldDisableAnalytics()) return;

  // Throttle rapid page view calls (same page within 1 second)
  const currentTime = Date.now();
  if (_lastPageView && currentTime - _lastPageView.time < 1000 &&
      _lastPageView.location === page_location) {
    return;
  }

  try {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'page_view', {
        page_title: page_title || document.title,
        page_location: page_location || window.location.href,
      });
      _lastPageView = { time: currentTime, location: page_location };
    }
  } catch (error) {
    console.error('Error tracking page view:', error);
  }
};

// Track the current page — convenience helper for post-consent and on-load scenarios
export const trackCurrentPage = () => {
  trackPageView(document.title, window.location.href);
};

// Sends a GA4 event with named parameters. Silently no-ops without consent or with Do Not Track.
export const trackEvent = (name, params = {}) => {
  if (shouldDisableAnalytics()) return;
  if (!name || typeof name !== 'string') {
    console.warn('Invalid event name for trackEvent:', name);
    return;
  }
  try {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', name, params);
    }
  } catch (error) {
    console.error('Error tracking event:', error);
  }
};

// Key events. Mark contact_email, cv_download and paper_click as key events in
// GA4 Admin > Data display > Events so they show up as conversions.
// `location` is where on the site the click happened (e.g. 'home_hero', 'cv_page').
export const trackContactEmail = (method, location) =>
  trackEvent('contact_email', { method, location });            // method: 'mailto' | 'copy'

export const trackCvDownload = (location) =>
  trackEvent('cv_download', { location });

export const trackPaperClick = (paperTitle, location, linkUrl) =>
  trackEvent('paper_click', { paper_title: paperTitle, location, link_url: linkUrl });

// Secondary events, useful for context but not key events.
export const trackOutboundClick = (destination, location) =>
  trackEvent('outbound_click', { destination, location });      // destination: 'LinkedIn', 'GitHub', ...

// Enhanced opt-out/opt-in with cache invalidation
export const optOutOfAnalytics = () => {
  try {
    localStorage.setItem('ga-opt-out', 'true');
    window['ga-disable-' + GA_MEASUREMENT_ID] = true;
    _cachedConsentState = null; // Invalidate cache
  } catch (error) {
    console.error('Error opting out of analytics:', error);
  }
};

export const optInToAnalytics = () => {
  try {
    localStorage.removeItem('ga-opt-out');
    window['ga-disable-' + GA_MEASUREMENT_ID] = false;
    _cachedConsentState = null; // Invalidate cache
  } catch (error) {
    console.error('Error opting into analytics:', error);
  }
};

// Utility to clear analytics caches (useful for testing)
export const clearAnalyticsCaches = () => {
  _cachedDNTState = null;
  _cachedConsentState = null;
};
