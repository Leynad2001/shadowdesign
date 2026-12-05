// Transporte local del panel: habla con el servidor de `herramientas/servidor-panel.mjs`.
// El panel arma el mismo lote de `archivos` que para GitHub; aquí solo se
// convierte a base64 lo que va en bytes y se envía al endpoint /api/lote.

const API = new URL('../api/', import.meta.url);

function urlApi(nombre) {
  return new URL(nombre, API).href;
}

function aBase64(bytes) {
  const arreglo = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binario = '';
  const trozo = 0x8000;
  for (let i = 0; i < arreglo.length; i += trozo) {
    binario += String.fromCharCode.apply(null, arreglo.subarray(i, i + trozo));
  }
  return globalThis.btoa(binario);
}

function leerCatalogo(datos) {
  if (Array.isArray(datos)) return datos;
  if (datos && Array.isArray(datos.inmuebles)) return datos.inmuebles;
  return [];
}

/**
 * Comprueba si el panel se abrió desde el servidor local.
 * Nunca lanza: sin servidor (GitHub Pages) devuelve false.
 */
export async function esLocal({ fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== 'function') return false;
  // Publicado en GitHub Pages no hay servidor local: ni siquiera se pregunta,
  // para no dejar un 404 en la consola de cada visita.
  const host = globalThis.location?.hostname;
  if (host && !['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host)) return false;
  // El servidor local escucha siempre en el 8090. En cualquier otro puerto se
  // trata como vista previa estática y no se pregunta: así un `http.server`
  // de pruebas no deja un 404 en la consola.
  if (globalThis.location?.port !== '8090') return false;
  try {
    const respuesta = await fetchImpl(urlApi('salud'), { cache: 'no-store' });
    if (!respuesta.ok) return false;
    const datos = await respuesta.json();
    return Boolean(datos && datos.modo === 'local');
  } catch {
    return false;
  }
}

/** Lee `datos/inmuebles.json` del servidor local. */
export async function cargarLocal({ fetchImpl = globalThis.fetch } = {}) {
  let respuesta;
  try {
    respuesta = await fetchImpl(urlApi('datos'), { cache: 'no-store' });
  } catch {
    throw new Error('Sin conexión con el servidor local. Comprueba que siga abierto.');
  }
  if (!respuesta.ok) {
    throw new Error('No se pudo leer datos/inmuebles.json del servidor local.');
  }
  let datos;
  try {
    datos = await respuesta.json();
  } catch {
    throw new Error('El archivo datos/inmuebles.json no es un JSON válido.');
  }
  return { inmuebles: leerCatalogo(datos) };
}

/** Lee un archivo binario de `datos/` (por ejemplo una foto) del servidor local. */
export async function leerArchivoLocal(ruta, { fetchImpl = globalThis.fetch } = {}) {
  const limpia = String(ruta || '').replace(/\\/g, '/');
  if (!limpia.startsWith('datos/')) {
    throw new Error(`No se puede leer ${ruta} fuera de datos/.`);
  }
  const url = new URL(urlApi('archivo'));
  url.searchParams.set('ruta', limpia);
  const respuesta = await fetchImpl(url.href, { cache: 'no-store' });
  if (!respuesta.ok) {
    throw new Error(`No se encontró ${ruta} en el servidor local.`);
  }
  return new Uint8Array(await respuesta.arrayBuffer());
}

/**
 * Guarda un lote de archivos en el servidor local.
 * `archivos`: `[{ ruta, texto }]`, `[{ ruta, bytes }]` o `[{ ruta, borrar: true }]`.
 */
export async function guardarLocal(archivos = [], { fetchImpl = globalThis.fetch } = {}) {
  const lote = archivos.map((archivo) => {
    if (archivo && archivo.borrar) return { ruta: archivo.ruta, borrar: true };
    if (archivo && archivo.bytes !== undefined) {
      return { ruta: archivo.ruta, bytesBase64: aBase64(archivo.bytes) };
    }
    return { ruta: archivo.ruta, texto: String(archivo.texto ?? '') };
  });

  let respuesta;
  try {
    respuesta = await fetchImpl(urlApi('lote'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archivos: lote })
    });
  } catch {
    throw new Error('Sin conexión con el servidor local. Comprueba que siga abierto.');
  }

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }

  if (!respuesta.ok) {
    const detalle = datos && datos.error ? datos.error : `El servidor local respondió ${respuesta.status}`;
    throw new Error(detalle);
  }
  return datos || { ok: true, eliminadas: [] };
}
