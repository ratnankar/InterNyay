try {
  var CANON = 'internyay.com'
  var host = location.hostname
  if (host !== CANON && host !== 'api.internyay.com' && /(^|\.)internyay\.(com|me|in|online)$/.test(host)) {
    location.replace('https://' + CANON + location.pathname + location.search + location.hash)
  }
} catch (e) { }
try { if (localStorage.getItem('internyay_token')) document.documentElement.classList.add('has-session') } catch (e) { }
try { if (location.pathname.replace(/\/+$/, '') !== '') document.documentElement.classList.add('not-home') } catch (e) { }