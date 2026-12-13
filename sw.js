// Descifra en el teléfono. Lo que se guarda para usar sin internet queda cifrado.
importScripts("candado.js");
const BASE = "recetario-60b38c2400", FOTOS = "recetario-fotos";
const CASCARA = ["./", "index.html", "candado.js", "prueba", "manifest.webmanifest", "icono-180.png", "icono-192.png", "icono-512.png"];
const TIPOS = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", jpg: "image/jpeg", png: "image/png" };
let clave = null;

addEventListener("install", e => e.waitUntil(caches.open(BASE)
  .then(c => c.addAll(CASCARA.map(u => new Request(u, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n !== BASE && n !== FOTOS).map(n => caches.delete(n)))).then(() => clients.claim())));

async function miClave() {
  if (!clave) {
    const [telefono, codigo] = [await leerDato("telefono"), await leerDato("codigo")];
    if (telefono && codigo) clave = await claveDe(telefono, codigo);
  }
  return clave;
}

async function cifrado(nombre) {
  const deposito = await caches.open(nombre.startsWith("fotos/") ? FOTOS : BASE);
  let r = await deposito.match("c/" + nombre);
  if (!r) {
    r = await fetch("c/" + nombre, { cache: "reload" });
    if (r.ok) await deposito.put("c/" + nombre, r.clone()).catch(() => { /* sin lugar: se usa igual */ });
  }
  return r;
}

async function protegido(nombre) {
  const k = await miClave();
  if (!k) return Response.redirect(registration.scope, 302);
  const r = await cifrado(nombre === "app.html" ? "index.html" : nombre);
  if (!r.ok) return r;
  const datos = await abrir(k, new Uint8Array(await r.arrayBuffer()));
  return new Response(datos, { headers: { "Content-Type": TIPOS[nombre.split(".").pop()] } });
}

addEventListener("fetch", e => {
  const url = new URL(e.request.url), raiz = new URL(registration.scope);
  if (e.request.method !== "GET" || url.origin !== raiz.origin) return;
  const nombre = url.pathname.slice(raiz.pathname.length);
  if (nombre === "app.html" || nombre === "recetas.js" || nombre === "costos.js" || nombre.startsWith("fotos/"))
    e.respondWith(protegido(nombre));
  else
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(g => g || fetch(e.request)));
});
