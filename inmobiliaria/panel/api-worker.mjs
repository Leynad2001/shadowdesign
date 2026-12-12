// Transporte remoto del panel: habla con el Worker de Cloudflare, que guarda
// las credenciales y el token de GitHub. El navegador solo ve un token de
// sesión firmado, válido 8 horas.

const API = 'https://inmobiliaria-panel.leynadshadow.workers.dev';
const SESION = 'inmob_sesion';

function sesionGuardada() {
  try {
    return JSON.parse(globalThis.sessionStorage?.getItem(SESION) || 'null');
  } catch {
    return null;
  }
}

function autorizacion() {
  const datos = sesionGuardada();
  return datos && datos.token ? { Authorization: `Bearer ${datos.token}` } : {};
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

async function leerJson(respuesta) {
  try {
    return await respuesta.json();
  } catch {
    return null;
  }
}

function errorDe(respuesta, datos, respaldo) {
  if (datos && datos.error) return new Error(datos.error);
  return new Error(`${respaldo} (${respuesta.status})`);
}

/** Entra con usuario y contraseña; guarda el token de sesión. */
export async function entrar(usuario, clave, { fetchImpl = globalThis.fetch } = {}) {
  let respuesta;
  try {
    respuesta = await fetchImpl(`${API}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, clave })
    });
  } catch {
    throw new Error('Sin conexión con el servidor del panel. Comprueba tu internet.');
  }
  const datos = await leerJson(respuesta);
  if (!respuesta.ok || !datos || !datos.token) {
    throw errorDe(respuesta, datos, 'No se pudo entrar');
  }
  globalThis.sessionStorage?.setItem(SESION, JSON.stringify({
    usuario: datos.usuario,
    nombre: datos.nombre || datos.usuario,
    rol: datos.rol,
    token: datos.token
  }));
  return datos;
}

/** Comprueba que el token guardado siga valiendo. */
export async function comprobarSesion({ fetchImpl = globalThis.fetch } = {}) {
  const respuesta = await fetchImpl(`${API}/yo`, {
    headers: { ...autorizacion() },
    cache: 'no-store'
  });
  if (!respuesta.ok) return null;
  return leerJson(respuesta);
}

export async function cargarRemoto({ fetchImpl = globalThis.fetch } = {}) {
  let respuesta;
  try {
    respuesta = await fetchImpl(`${API}/datos`, {
      headers: { ...autorizacion() },
      cache: 'no-store'
    });
  } catch {
    throw new Error('Sin conexión con el servidor del panel. Comprueba tu internet.');
  }
  const datos = await leerJson(respuesta);
  if (!respuesta.ok) throw errorDe(respuesta, datos, 'No se pudo leer el catálogo');
  return { inmuebles: Array.isArray(datos?.inmuebles) ? datos.inmuebles : [] };
}

export async function leerArchivoRemoto(ruta, { fetchImpl = globalThis.fetch } = {}) {
  const url = new URL(`${API}/archivo`);
  url.searchParams.set('ruta', String(ruta || ''));
  const respuesta = await fetchImpl(url.href, {
    headers: { ...autorizacion() },
    cache: 'no-store'
  });
  if (!respuesta.ok) throw new Error(`No se encontró ${ruta} en el repositorio.`);
  return new Uint8Array(await respuesta.arrayBuffer());
}

export async function guardarRemoto(archivos = [], { fetchImpl = globalThis.fetch } = {}) {
  const lote = archivos.map((archivo) => {
    if (archivo && archivo.borrar) return { ruta: archivo.ruta, borrar: true };
    if (archivo && archivo.bytes !== undefined) {
      return { ruta: archivo.ruta, bytesBase64: aBase64(archivo.bytes) };
    }
    return { ruta: archivo.ruta, texto: String(archivo.texto ?? '') };
  });

  let respuesta;
  try {
    respuesta = await fetchImpl(`${API}/lote`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...autorizacion() },
      body: JSON.stringify({ archivos: lote })
    });
  } catch {
    throw new Error('Sin conexión con el servidor del panel. Comprueba tu internet.');
  }
  const datos = await leerJson(respuesta);
  if (!respuesta.ok) throw errorDe(respuesta, datos, 'No se pudo guardar');
  return datos || { ok: true };
}

export const transporteRemoto = {
  nombre: 'remoto',
  cargar: () => cargarRemoto(),
  guardar: (archivos) => guardarRemoto(archivos),
  leerArchivo: (ruta) => leerArchivoRemoto(ruta)
};

export { API };
