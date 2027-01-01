// Starts the app. Right after an update a phone can still hold some old files, and old and new ones don't fit together:
// then get them all fresh and open again, instead of hanging on "Loading…".
import('./app.js').then(() => sessionStorage.removeItem('retries'), async (error) => {
  console.error(error);
  const tries = Number(sessionStorage.getItem('retries')), files = performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\.(js|css)$/.test(n));
  const again = async () => {
    await Promise.allSettled([location.pathname, 'app.js', ...files].map((f) => fetch(f, { cache: 'reload' })));
    location.reload();
  };
  sessionStorage.setItem('retries', tries + 1);
  if (tries < 2) return again();
  const button = Object.assign(document.createElement('button'), { textContent: 'Try again', onclick: again });
  document.querySelector('#app p').replaceChildren('The app could not open. Check your connection. ', button);
});
