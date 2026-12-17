// Servidor local del panel: permite editar el catálogo sin conexión.
//
// Sirve `sitio/` como raíz (igual que en producción) y monta `web/panel/` en
// `/panel/`, de modo que `../assets/js/modelo.mjs` resuelve igual que publicado.
// Expone tres endpoints para el transporte local del panel:
//   GET  /api/salud   → { modo: 'local' }
//   GET  /api/datos   → el contenido de datos/inmuebles.json
//   GET  /api/archivo → bytes de un archivo dentro de datos/ (fotos)
//   PUT  /api/lote    → { archivos: [{ ruta, texto } | { ruta, bytesBase64 } | { ruta, borrar }] }
//
// Escucha solo en 127.0.0.1. Sin dependencias.

import { execFile } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generar } from './generar.mjs';
import { validarCatalogo } from './lib/modelo.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const RUTA_DATOS = 'datos/inmuebles.json';
const CARPETA_DATOS = 'datos';
const MAX_CUERPO = 60 * 1024 * 1024;
const PUERTO_POR_DEFECTO = 8090;

const TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

async function existe(ruta) {
  try {
    await stat(ruta);
    return true;
  } catch {
    return false;
  }
}

const ejecutar = promisify(execFile);

/**
 * Regenera `sitio/` con el código que hay en disco.
 *
 * En el proyecto real el generador se lanza en un proceso aparte: si no, el
 * servidor seguiría usando las plantillas que cargó al arrancar y los campos
 * nuevos (por ejemplo los de la ficha ampliada) no llegarían a las páginas.
 * En las pruebas, que trabajan sobre una carpeta temporal sin `herramientas/`,
 * se genera en memoria.
 */
async function regenerarSitio(raiz, destino) {
  const generador = join(raiz, 'herramientas', 'generar.mjs');
  if (!(await existe(generador))) {
    return generar({ raiz, destino });
  }
  await ejecutar(process.execPath, [generador], {
    cwd: raiz,
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024
  });
  return { eliminadas: [] };
}

function leerCatalogo(datos) {
  if (Array.isArray(datos)) return datos;
  if (datos && Array.isArray(datos.inmuebles)) return datos.inmuebles;
  return [];
}

function responderJSON(res, estado, datos) {
  const cuerpo = JSON.stringify(datos);
  res.writeHead(estado, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(cuerpo),
    'Cache-Control': 'no-store'
  });
  res.end(cuerpo);
}

function responderError(res, estado, mensaje) {
  responderJSON(res, estado, { error: mensaje });
}

function leerCuerpo(req) {
  return new Promise((resolver, rechazar) => {
    const trozos = [];
    let total = 0;
    req.on('data', (trozo) => {
      total += trozo.length;
      if (total > MAX_CUERPO) {
        rechazar(Object.assign(new Error('El envío es demasiado grande.'), { estado: 413 }));
        req.destroy();
        return;
      }
      trozos.push(trozo);
    });
    req.on('end', () => resolver(Buffer.concat(trozos)));
    req.on('error', rechazar);
  });
}

async function leerJSON(req) {
  const crudo = await leerCuerpo(req);
  if (crudo.length === 0) {
    throw Object.assign(new Error('El envío está vacío.'), { estado: 400 });
  }
  try {
    return JSON.parse(crudo.toString('utf8'));
  } catch {
    throw Object.assign(new Error('El envío no es un JSON válido.'), { estado: 400 });
  }
}

/** Resuelve una ruta del lote y la confina a `datos/`. Devuelve null si se sale. */
function absolutaEnDatos(raiz, ruta) {
  if (typeof ruta !== 'string' || !ruta.trim() || ruta.includes('\0')) return null;
  const dirDatos = resolve(raiz, CARPETA_DATOS);
  const absoluta = resolve(raiz, ruta);
  if (!absoluta.startsWith(dirDatos + sep)) return null;
  return absoluta;
}

/** Resuelve una ruta estática y la confina a su base. Devuelve null si se sale. */
function absolutaEnBase(base, relativo) {
  const raizBase = resolve(base);
  const absoluta = resolve(raizBase, relativo);
  if (absoluta !== raizBase && !absoluta.startsWith(raizBase + sep)) return null;
  return absoluta;
}

function cabeceraTipo(ruta) {
  return TIPOS_MIME[extname(ruta).toLowerCase()] || 'application/octet-stream';
}

async function servirArchivo(req, res, ruta) {
  let info;
  try {
    info = await stat(ruta);
  } catch {
    responderError(res, 404, 'No se encontró el archivo.');
    return;
  }
  if (info.isDirectory()) {
    await servirArchivo(req, res, join(ruta, 'index.html'));
    return;
  }

  res.writeHead(200, {
    'Content-Type': cabeceraTipo(ruta),
    'Content-Length': info.size,
    'Cache-Control': 'no-store'
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(ruta).pipe(res);
}

async function servirEstatico(req, res, { raiz, camino }) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    responderError(res, 405, 'Método no permitido.');
    return;
  }

  let pathname;
  let relativo;
  let base;
  try {
    pathname = decodeURIComponent(camino);
  } catch {
    responderError(res, 400, 'La ruta no es válida.');
    return;
  }

  if (pathname === '/panel' || pathname === '/panel/') {
    await servirArchivo(req, res, join(raiz, 'web', 'panel', 'index.html'));
    return;
  }

  if (pathname.startsWith('/panel/')) {
    base = join(raiz, 'web', 'panel');
    relativo = pathname.slice('/panel/'.length);
  } else {
    base = join(raiz, 'sitio');
    relativo = pathname.replace(/^\/+/, '');
  }

  if (!relativo || relativo.endsWith('/')) relativo = `${relativo}index.html`;

  const absoluta = absolutaEnBase(base, relativo);
  if (!absoluta) {
    responderError(res, 403, 'La ruta queda fuera de la carpeta servida.');
    return;
  }
  await servirArchivo(req, res, absoluta);
}

async function apiArchivo(res, raiz, url) {
  if (url.searchParams.get('ruta') === null) {
    responderError(res, 400, 'Falta la ruta del archivo.');
    return;
  }
  const absoluta = absolutaEnDatos(raiz, url.searchParams.get('ruta'));
  if (!absoluta) {
    responderError(res, 400, 'La ruta queda fuera de datos/.');
    return;
  }
  let bytes;
  try {
    bytes = await readFile(absoluta);
  } catch {
    responderError(res, 404, 'No se encontró el archivo.');
    return;
  }
  res.writeHead(200, {
    'Content-Type': cabeceraTipo(absoluta),
    'Content-Length': bytes.length,
    'Cache-Control': 'no-store'
  });
  res.end(bytes);
}

async function apiDatos(res, raiz) {
  let texto;
  try {
    texto = await readFile(join(raiz, RUTA_DATOS), 'utf8');
  } catch {
    responderError(res, 404, 'No se encontró datos/inmuebles.json.');
    return;
  }
  const cuerpo = texto;
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(cuerpo),
    'Cache-Control': 'no-store'
  });
  res.end(cuerpo);
}

async function apiLote(req, res, raiz) {
  if (req.method !== 'PUT') {
    responderError(res, 405, 'Método no permitido.');
    return;
  }

  const cuerpo = await leerJSON(req);
  const archivos = cuerpo && Array.isArray(cuerpo.archivos) ? cuerpo.archivos : null;
  if (!archivos || archivos.length === 0) {
    responderError(res, 400, 'El lote no trae archivos.');
    return;
  }

  // 1. Todas las rutas deben quedar dentro de datos/.
  const entradas = [];
  for (const archivo of archivos) {
    if (!archivo || typeof archivo !== 'object') {
      responderError(res, 400, 'Hay un archivo del lote mal formado.');
      return;
    }
    const absoluta = absolutaEnDatos(raiz, archivo.ruta);
    if (!absoluta) {
      responderError(res, 400, `La ruta ${archivo.ruta || '(vacía)'} queda fuera de datos/.`);
      return;
    }
    if (!archivo.borrar && typeof archivo.texto !== 'string' && typeof archivo.bytesBase64 !== 'string') {
      responderError(res, 400, `El archivo ${archivo.ruta} no trae texto ni bytesBase64.`);
      return;
    }
    entradas.push({ archivo, absoluta });
  }

  // 2. El catálogo se valida antes de tocar nada.
  const entradaCatalogo = entradas.find(({ archivo }) =>
    archivo.ruta.replace(/\\/g, '/') === RUTA_DATOS && typeof archivo.texto === 'string');
  if (!entradaCatalogo) {
    responderError(res, 400, 'El lote debe incluir datos/inmuebles.json.');
    return;
  }

  let catalogo;
  try {
    catalogo = JSON.parse(entradaCatalogo.archivo.texto);
  } catch {
    responderError(res, 400, 'El catálogo no es un JSON válido.');
    return;
  }

  let config;
  try {
    config = JSON.parse(await readFile(join(raiz, 'datos', 'config.json'), 'utf8'));
  } catch {
    responderError(res, 500, 'No se pudo leer datos/config.json.');
    return;
  }

  const errores = validarCatalogo(leerCatalogo(catalogo), { demo: config.demo === true });
  if (errores.length > 0) {
    responderError(res, 400, `El catálogo no es válido:\n- ${errores.join('\n- ')}`);
    return;
  }

  // 3. Escritura: texto, bytes en base64 o borrado.
  try {
    for (const { archivo, absoluta } of entradas) {
      if (archivo.borrar) {
        await rm(absoluta, { force: true });
        continue;
      }
      await mkdir(dirname(absoluta), { recursive: true });
      if (typeof archivo.bytesBase64 === 'string') {
        await writeFile(absoluta, Buffer.from(archivo.bytesBase64, 'base64'));
      } else {
        await writeFile(absoluta, archivo.texto, 'utf8');
      }
    }
  } catch (error) {
    responderError(res, 500, `No se pudo escribir en datos/: ${error.message}`);
    return;
  }

  // 4. Regenerar el sitio con lo recién guardado.
  let resultado;
  try {
    resultado = await regenerarSitio(raiz, join(raiz, 'sitio'));
  } catch (error) {
    responderError(res, 500, `Los datos se guardaron pero el sitio no se regeneró: ${error.message}`);
    return;
  }

  responderJSON(res, 200, { ok: true, eliminadas: resultado.eliminadas });
}

async function manejar(req, res, raiz) {
  const url = new URL(req.url, 'http://127.0.0.1');
  const camino = url.pathname;

  if (camino === '/api/salud') {
    if (req.method !== 'GET') {
      responderError(res, 405, 'Método no permitido.');
      return;
    }
    responderJSON(res, 200, { modo: 'local' });
    return;
  }

  if (camino === '/api/datos') {
    if (req.method !== 'GET') {
      responderError(res, 405, 'Método no permitido.');
      return;
    }
    await apiDatos(res, raiz);
    return;
  }

  if (camino === '/api/archivo') {
    if (req.method !== 'GET') {
      responderError(res, 405, 'Método no permitido.');
      return;
    }
    await apiArchivo(res, raiz, url);
    return;
  }

  if (camino === '/api/lote') {
    await apiLote(req, res, raiz);
    return;
  }

  if (camino.startsWith('/api/')) {
    responderError(res, 404, 'Ese endpoint no existe.');
    return;
  }

  await servirEstatico(req, res, { raiz, camino });
}

/**
 * Crea el servidor local del panel.
 * @param {{ raiz?: string, puerto?: number }} opciones
 * @returns {Promise<{ puerto: number, cerrar: () => Promise<void> }>}
 */
export async function crearServidor({ raiz = process.cwd(), puerto = PUERTO_POR_DEFECTO } = {}) {
  const destino = join(raiz, 'sitio');
  if (!(await existe(destino))) {
    await regenerarSitio(raiz, destino);
  }

  const servidor = createServer((req, res) => {
    manejar(req, res, raiz).catch((error) => {
      if (!res.headersSent) {
        responderError(res, error.estado || 500, error.message || 'Error interno del servidor.');
      } else {
        res.end();
      }
    });
  });

  servidor.on('clientError', (error, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  });

  await new Promise((listo, fallo) => {
    servidor.once('error', fallo);
    servidor.listen(puerto, '127.0.0.1', () => {
      servidor.off('error', fallo);
      listo();
    });
  });

  const direccion = servidor.address();
  return {
    puerto: typeof direccion === 'object' && direccion ? direccion.port : puerto,
    cerrar: () => new Promise((listo, fallo) => {
      servidor.close((error) => (error ? fallo(error) : listo()));
    })
  };
}

const esPrincipal = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const raiz = process.cwd();
  try {
    const { puerto } = await crearServidor({ raiz });
    console.log(`Panel local en http://127.0.0.1:${puerto}/panel/`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
