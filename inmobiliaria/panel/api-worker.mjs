// Transporte remoto del panel con Appwrite Functions. El navegador usa la
// sesión de Appwrite y llama a la Function `panel-github`, que guarda el token
// de GitHub en el servidor. El contrato público sigue siendo el mismo:
// cargar(), guardar(archivos) y leerArchivo(ruta).

const LIMITE_LOTE = 4_000_000;

function aBase64(bytes) {
  const arreglo = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binario = '';
  const trozo = 0x8000;
  for (let i = 0; i < arreglo.length; i += trozo) {
    binario += String.fromCharCode.apply(null, arreglo.subarray(i, i + trozo));
  }
  return globalThis.btoa(binario);
}

function deBase64(texto) {
  const binario = globalThis.atob(String(texto || ''));
  const arreglo = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) arreglo[i] = binario.charCodeAt(i);
  return arreglo;
}

/** Prepara el lote que viaja en una única ejecución (un commit atómico). */
export function prepararLote(archivos = []) {
  return archivos.map((archivo) => {
    if (archivo && archivo.borrar) return { ruta: archivo.ruta, borrar: true };
    if (archivo && archivo.bytes !== undefined) {
      return { ruta: archivo.ruta, bytesBase64: aBase64(archivo.bytes) };
    }
    return { ruta: archivo.ruta, texto: String(archivo.texto ?? '') };
  });
}

function leerRespuesta(ejecucion, respaldo) {
  const estado = Number(ejecucion?.responseStatusCode || 0);
  let datos = null;
  try {
    datos = JSON.parse(ejecucion?.responseBody || '{}');
  } catch {
    datos = null;
  }
  if (estado < 200 || estado >= 300 || ejecucion?.status === 'failed') {
    throw new Error(datos?.error || respaldo);
  }
  return datos || {};
}

async function dependenciasPorDefecto() {
  const [modCuenta, modConfig] = await Promise.all([
    import('../assets/js/cuenta.mjs'),
    import('../assets/js/appwrite-config.mjs')
  ]);
  return { ejecutarFuncion: modCuenta.ejecutarFuncion, config: modConfig.APPWRITE };
}

export async function cargarRemoto({ deps = null } = {}) {
  const base = deps || await dependenciasPorDefecto();
  let ejecucion;
  try {
    ejecucion = await base.ejecutarFuncion(base.config.funcion, { method: 'GET', xpath: '/datos' });
  } catch {
    throw new Error('Sin conexión con el servidor del panel. Comprueba tu internet.');
  }
  const datos = leerRespuesta(ejecucion, 'No se pudo leer el catálogo');
  return { inmuebles: Array.isArray(datos?.inmuebles) ? datos.inmuebles : [] };
}

export async function leerArchivoRemoto(ruta, { deps = null } = {}) {
  const base = deps || await dependenciasPorDefecto();
  let ejecucion;
  try {
    ejecucion = await base.ejecutarFuncion(base.config.funcion, {
      method: 'GET',
      xpath: `/archivo?ruta=${encodeURIComponent(String(ruta || ''))}`
    });
  } catch {
    throw new Error('Sin conexión con el servidor del panel. Comprueba tu internet.');
  }
  let datos;
  try {
    datos = leerRespuesta(ejecucion, `No se encontró ${ruta} en el repositorio.`);
  } catch (error) {
    throw new Error(error.message || `No se encontró ${ruta} en el repositorio.`);
  }
  if (typeof datos?.bytesBase64 !== 'string') {
    throw new Error(`No se encontró ${ruta} en el repositorio.`);
  }
  return deBase64(datos.bytesBase64);
}

const LIMITE_TANDA = 4_000_000;

/** Reparte el lote en tandas que quepan en el límite; el catálogo va al final. */
export function trocearLote(lote = [], limite = LIMITE_TANDA) {
  const esCatalogo = (item) => item && item.ruta === 'datos/inmuebles.json' && typeof item.texto === 'string';
  const prioridad = [...lote.filter((item) => !esCatalogo(item)), ...lote.filter(esCatalogo)];
  const tandas = [];
  let actual = [];
  for (const item of prioridad) {
    const tamano = JSON.stringify({ archivos: [...actual, item] }).length;
    if (tamano > limite) {
      if (actual.length === 0) {
        throw new Error('El lote es demasiado grande para guardarlo de una vez. Prueba con menos fotos o más ligeras.');
      }
      tandas.push(actual);
      actual = [item];
      if (JSON.stringify({ archivos: actual }).length > limite) {
        throw new Error('El lote es demasiado grande para guardarlo de una vez. Prueba con menos fotos o más ligeras.');
      }
    } else {
      actual.push(item);
    }
  }
  if (actual.length > 0) tandas.push(actual);
  return tandas;
}

export async function guardarRemoto(archivos = [], { deps = null } = {}) {
  const lote = prepararLote(archivos);
  const tandas = JSON.stringify({ archivos: lote }).length <= LIMITE_TANDA ? [lote] : trocearLote(lote);
  const base = deps || await dependenciasPorDefecto();
  let ultimo = null;
  for (const tanda of tandas) {
    const cuerpo = JSON.stringify({ archivos: tanda });
    let ejecucion;
    try {
      ejecucion = await base.ejecutarFuncion(base.config.funcion, {
        method: 'PUT',
        xpath: '/lote',
        body: cuerpo
      });
    } catch {
      throw new Error('Sin conexión con el servidor del panel. Comprueba tu internet.');
    }
    ultimo = leerRespuesta(ejecucion, 'No se pudo guardar') || { ok: true };
  }
  return ultimo || { ok: true };
}

/** Devuelve el usuario/rol actual desde la sesión de Appwrite, o null. */
export async function comprobarSesion({ deps = null } = {}) {
  const mod = deps || await import('../assets/js/cuenta.mjs');
  const usuario = await mod.sesionActual({ forzar: true });
  if (!usuario) return null;
  return {
    usuario: usuario.$id || usuario.email || '',
    nombre: usuario.name || usuario.email || 'Cuenta',
    rol: mod.esAdmin(usuario) ? 'admin' : 'consulta'
  };
}

export const transporteRemoto = {
  nombre: 'remoto',
  cargar: () => cargarRemoto(),
  guardar: (archivos) => guardarRemoto(archivos),
  leerArchivo: (ruta) => leerArchivoRemoto(ruta)
};
