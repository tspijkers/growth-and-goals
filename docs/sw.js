// Growth, Income & Goals: service worker for the home-screen app.
// It saves nothing: every page and file still comes fresh from the internet,
// so updates show up right away. With no connection, pages show a short
// "You're offline" note instead of the browser's error.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const OFFLINE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>You're offline</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f7f9;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;color:#14171f">
<div style="max-width:340px;padding:32px;background:#fff;border:1px solid #e3e6eb;border-radius:20px;text-align:center">
<h1 style="font-size:20px;margin:0 0 8px">You're offline</h1>
<p style="margin:0 0 20px;color:#5d6472;line-height:1.5">Growth, Income &amp; Goals needs an internet connection. Check your connection and try again.</p>
<button onclick="location.reload()" style="font:inherit;font-weight:600;padding:10px 18px;border-radius:10px;border:0;background:#2f6fde;color:#fff">Try again</button>
</div></body></html>`;

self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
