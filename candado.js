// Código de activación y descifrado (misma cuenta que codigos.py y Candado.java).
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const limpiar = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, "");

// Clave del contenido = código XOR huella del teléfono. Con otro teléfono sale otra clave.
async function claveDe(telefono, codigo) {
  const c = limpiar(codigo);
  if (c.length !== 26) return null;
  const datos = new Uint8Array(16);
  let acumulado = 0, bits = 0, n = 0;
  for (const letra of c) {
    const v = LETRAS.indexOf(letra);
    if (v < 0) return null;
    acumulado = ((acumulado << 5) | v) & 0xFFFF;
    bits += 5;
    if (bits >= 8 && n < 16) { bits -= 8; datos[n++] = acumulado >> bits; }
  }
  const huella = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("recetario:" + limpiar(telefono))));
  datos.forEach((_, i) => { datos[i] ^= huella[i]; });
  return crypto.subtle.importKey("raw", datos, "AES-CTR", false, ["decrypt"]);
}

// Cada archivo: 16 bytes de vector inicial y el contenido en AES-CTR.
const abrir = (clave, cifrado) =>
  crypto.subtle.decrypt({ name: "AES-CTR", counter: cifrado.slice(0, 16), length: 128 }, clave, cifrado.slice(16));

// Lo guardado en el teléfono; lo leen la pantalla de activación y el service worker.
function almacen(modo, hacer) {
  return new Promise((bien, mal) => {
    const pedido = indexedDB.open("recetario-activacion", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("datos");
    pedido.onerror = () => mal(pedido.error);
    pedido.onsuccess = () => {
      const t = pedido.result.transaction("datos", modo);
      const r = hacer(t.objectStore("datos"));
      t.oncomplete = () => { pedido.result.close(); bien(r.result); };
      t.onerror = t.onabort = () => { pedido.result.close(); mal(t.error); };
    };
  });
}
const leerDato = k => almacen("readonly", s => s.get(k));
const guardarDato = (k, v) => almacen("readwrite", s => s.put(v, k));

async function claveSiSirve(telefono, codigo) {
  const clave = await claveDe(telefono, codigo);
  if (!clave) return null;
  const r = await fetch("prueba");
  if (!r.ok) throw new Error("Sin conexión");
  const marca = new TextDecoder().decode(await abrir(clave, new Uint8Array(await r.arrayBuffer())));
  return marca === "RECETARIO-OK" ? clave : null;
}
