// Runs before the page paints (loaded in <head>), so a visitor who picked dark
// never sees a flash of light. Everyone else gets the light default from the CSS.
// An external file because the site's CSP blocks inline scripts.
(function () {
  try {
    localStorage.removeItem('sa-theme')
    if (localStorage.getItem('sa-theme-choice') === 'dark') {
      document.documentElement.dataset.theme = 'dark'
      document.documentElement.style.colorScheme = 'dark'
    }
  } catch {
    // Storage blocked: stay on the light default
  }
})()
