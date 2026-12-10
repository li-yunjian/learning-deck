'use strict';
// Increment for app-shell releases only. Encrypted content is fetched separately.
const CACHE = 'learning-deck-v1.2-math-1-' + self.registration.scope;
const CACHE_PREFIX = 'learning-deck-';
const ROOT = self.registration.scope;
const SHELL = ['./','./index.html','./styles.css','./deck.js','./app.js','./math.js','./editor/model.js','./sync.js','./review-state.js','./vendor/katex.min.js','./vendor/katex.min.css','./vendor/fonts/KaTeX_AMS-Regular.woff2','./vendor/fonts/KaTeX_Caligraphic-Bold.woff2','./vendor/fonts/KaTeX_Caligraphic-Regular.woff2','./vendor/fonts/KaTeX_Fraktur-Bold.woff2','./vendor/fonts/KaTeX_Fraktur-Regular.woff2','./vendor/fonts/KaTeX_Main-Bold.woff2','./vendor/fonts/KaTeX_Main-BoldItalic.woff2','./vendor/fonts/KaTeX_Main-Italic.woff2','./vendor/fonts/KaTeX_Main-Regular.woff2','./vendor/fonts/KaTeX_Math-BoldItalic.woff2','./vendor/fonts/KaTeX_Math-Italic.woff2','./vendor/fonts/KaTeX_SansSerif-Bold.woff2','./vendor/fonts/KaTeX_SansSerif-Italic.woff2','./vendor/fonts/KaTeX_SansSerif-Regular.woff2','./vendor/fonts/KaTeX_Script-Regular.woff2','./vendor/fonts/KaTeX_Size1-Regular.woff2','./vendor/fonts/KaTeX_Size2-Regular.woff2','./vendor/fonts/KaTeX_Size3-Regular.woff2','./vendor/fonts/KaTeX_Size4-Regular.woff2','./vendor/fonts/KaTeX_Typewriter-Regular.woff2','./manifest.webmanifest','./icons/apple-touch-icon.png','./icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png'];
const SHELL_URLS = new Set(SHELL.map(p=>new URL(p,ROOT).href));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new Request(new URL(path,ROOT),{cache:'reload'})))));
  // Do not force a new worker to take over an open, older version of the page.
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(n=>n.startsWith(CACHE_PREFIX)&&n.endsWith(ROOT)&&n!==CACHE).map(n=>caches.delete(n)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET' || !req.url.startsWith(ROOT)) return;
  if(req.mode==='navigate' && [ROOT,new URL('index.html',ROOT).href].includes(new URL(req.url).origin+new URL(req.url).pathname)) {
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(new URL('index.html',ROOT).href)).then(cached=>cached||fetch(req)));
  } else if(SHELL_URLS.has(req.url)) {
    event.respondWith(caches.open(CACHE).then(cache=>cache.match(req)).then(cached=>cached||fetch(req)));
  }
});
