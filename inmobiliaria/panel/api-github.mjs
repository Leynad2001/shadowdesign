// Cliente mínimo de la API de GitHub para el panel: lectura del catálogo y
// guardado atómico (un solo commit). Sin dependencias: usa `fetch` y `atob`.

const API = 'https://api.github.com';
const RUTA_DATOS = 'datos/inmuebles.json';
const VERSION = '2022-11-28';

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
  const limpio = String(texto || '').replace(/\s+/g, '');
  const binario = globalThis.atob(limpio);
  const arreglo = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) {
    arreglo[i] = binario.charCodeAt(i);
  }
  return arreglo;
}

function rutaRama(branch) {
  return String(branch || 'main').split('/').map(encodeURIComponent).join('/');
}

async function pedir(url, { token, metodo = 'GET', cuerpo, fetchImpl, contexto = '' }) {
  const cabeceras = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': VERSION
  };
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';

  let respuesta;
  try {
    respuesta = await fetchImpl(url, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
    });
  } catch {
    throw new Error('Sin conexión con GitHub');
  }

  if (!respuesta.ok) {
    if (respuesta.status === 401 || respuesta.status === 403) {
      throw new Error('El token no es válido o caducó');
    }
    if (respuesta.status === 404 && contexto === 'contenido') {
      throw new Error('No se encontró datos/inmuebles.json en el repositorio. Revisa el usuario, el repositorio y la rama.');
    }
    if (respuesta.status === 422 && contexto === 'commit') {
      throw new Error('Otro dispositivo guardó antes. Vuelve a cargar los datos');
    }
    let detalle = '';
    try {
      const datos = await respuesta.json();
      if (datos && datos.message) detalle = `: ${datos.message}`;
    } catch {
      // sin cuerpo útil
    }
    throw new Error(`GitHub respondió ${respuesta.status}${detalle}`);
  }

  return respuesta.json();
}

function leerCatalogo(datos) {
  if (Array.isArray(datos)) return datos;
  if (datos && Array.isArray(datos.inmuebles)) return datos.inmuebles;
  return [];
}

/** Lee `datos/inmuebles.json` del repositorio y devuelve el catálogo. */
export async function cargar({ token, owner, repo, branch = 'main', ruta = RUTA_DATOS, fetchImpl = globalThis.fetch }) {
  const url = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`;
  const datos = await pedir(url, { token, fetchImpl, contexto: 'contenido' });

  if (datos && datos.encoding && datos.encoding !== 'base64') {
    throw new Error('El archivo de datos es demasiado grande o no es de texto.');
  }
  if (!datos || typeof datos.content !== 'string') {
    throw new Error('No se pudo leer datos/inmuebles.json del repositorio.');
  }

  const texto = new TextDecoder().decode(deBase64(datos.content));
  let catalogo;
  try {
    catalogo = JSON.parse(texto);
  } catch {
    throw new Error('El archivo datos/inmuebles.json no es un JSON válido.');
  }
  return { inmuebles: leerCatalogo(catalogo) };
}

/** Lee un archivo binario del repositorio (por ejemplo una foto). */
export async function leerArchivo({ token, owner, repo, branch = 'main', ruta, fetchImpl = globalThis.fetch }) {
  const url = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`;
  const datos = await pedir(url, { token, fetchImpl, contexto: 'contenido' });
  if (!datos || typeof datos.content !== 'string' || (datos.encoding && datos.encoding !== 'base64')) {
    throw new Error(`No se pudo leer ${ruta} del repositorio.`);
  }
  return deBase64(datos.content);
}

/**
 * Guarda todos los archivos en un solo commit.
 * `archivos`: `[{ ruta, texto }]`, `[{ ruta, bytes }]` o `[{ ruta, borrar: true }]`.
 */
export async function guardar({
  token,
  owner,
  repo,
  branch = 'main',
  archivos = [],
  mensaje = 'Actualiza el catálogo de inmuebles desde el panel',
  fetchImpl = globalThis.fetch
}) {
  const base = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const rama = rutaRama(branch);

  // 1. Rama actual y árbol del commit padre.
  const referencia = await pedir(`${base}/git/ref/heads/${rama}`, { token, fetchImpl });
  const padre = referencia && referencia.object && referencia.object.sha;
  if (!padre) throw new Error('No se pudo leer la rama del repositorio.');

  const commitPadre = await pedir(`${base}/git/commits/${padre}`, { token, fetchImpl });
  const arbolPadre = commitPadre && commitPadre.tree && commitPadre.tree.sha;
  if (!arbolPadre) throw new Error('No se pudo leer el árbol del repositorio.');

  // 2. Un blob por archivo nuevo o modificado; los borrados van con sha null.
  const entradas = [];
  for (const archivo of archivos) {
    if (archivo && archivo.borrar) {
      entradas.push({ path: archivo.ruta, mode: '100644', type: 'blob', sha: null });
      continue;
    }
    const bytes = archivo.bytes !== undefined
      ? (archivo.bytes instanceof Uint8Array ? archivo.bytes : new Uint8Array(archivo.bytes))
      : new TextEncoder().encode(String(archivo.texto ?? ''));
    const blob = await pedir(`${base}/git/blobs`, {
      token,
      fetchImpl,
      metodo: 'POST',
      cuerpo: { content: aBase64(bytes), encoding: 'base64' }
    });
    if (!blob || !blob.sha) throw new Error('No se pudo subir un archivo al repositorio.');
    entradas.push({ path: archivo.ruta, mode: '100644', type: 'blob', sha: blob.sha });
  }

  // 3. Árbol nuevo sobre el del padre; no se mueve la rama antes del PATCH.
  const arbol = await pedir(`${base}/git/trees`, {
    token,
    fetchImpl,
    metodo: 'POST',
    cuerpo: { base_tree: arbolPadre, tree: entradas }
  });
  if (!arbol || !arbol.sha) throw new Error('No se pudo crear el árbol del repositorio.');

  const commit = await pedir(`${base}/git/commits`, {
    token,
    fetchImpl,
    metodo: 'POST',
    cuerpo: { message: mensaje, tree: arbol.sha, parents: [padre] },
    contexto: 'commit'
  });
  if (!commit || !commit.sha) throw new Error('No se pudo crear el commit.');

  // 4. Solo ahora se mueve la rama.
  await pedir(`${base}/git/refs/heads/${rama}`, {
    token,
    fetchImpl,
    metodo: 'PATCH',
    cuerpo: { sha: commit.sha, force: false }
  });

  return { commit: commit.sha };
}
