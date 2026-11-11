// Private dashboard: never cache authenticated pages, API responses or metrics.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 if(event.request.mode==='navigate'&&new URL(event.request.url).origin===self.location.origin){
  event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jamal — Sem conexão</title><body style="background:#0b1117;color:#eef4f7;font:18px system-ui;padding:40px"><h1>Sem conexão</h1><p>Conecte-se à internet para abrir seus dados privados.</p><button onclick="location.reload()">Tentar novamente</button></body></html>',{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})));
 }
});
