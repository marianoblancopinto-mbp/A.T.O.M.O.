/*
 * Service worker mínimo para que el navegador ofrezca "Instalar A.T.O.M.O.".
 * No guarda nada en caché: todo (la API, el estado de la partida, los
 * archivos del juego) sale siempre de la red, así una versión nueva llega
 * enseguida y nadie juega con datos viejos. Sólo si no hay conexión al abrir
 * la aplicación muestra un aviso en lugar de la página de error del navegador.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const OFFLINE = `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>A.T.O.M.O.</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#000;color:#0f0;
font-family:monospace;text-align:center;padding:24px}</style></head>
<body><div><h1>A.T.O.M.O.</h1><p>Sin conexión. Revisá internet y volvé a abrir el juego.</p></div></body></html>`;

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.mode !== 'navigate') return; // el resto va directo a la red, sin pasar por acá
    event.respondWith(fetch(req).catch(() =>
        new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
