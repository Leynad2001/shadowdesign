// Catálogo y fotos en vivo: el panel publica el catálogo y las fotos en un
// bucket público de Appwrite; si no responde, se usa el sitio estático.
import { APPWRITE } from './appwrite-config.mjs';

const ARCHIVO_CATALOGO = 'inmuebles';
let versionPublica = 0;

/** Id estable del archivo de una foto en el bucket público. */
export function idFotoPublica(ref, archivo) {
  const bruto = `f-${String(ref || '')}-${String(archivo || '')}`
    .replace(/[^A-Za-z0-9._-]/g, '-')
    .replace(/^-+/, '');
  if (bruto.length <= 36) return bruto;
  let hash = 5381;
  for (let i = 0; i < bruto.length; i += 1) {
    hash = ((hash * 33) ^ bruto.charCodeAt(i)) >>> 0;
  }
  return `${bruto.slice(0, 27)}-${hash.toString(36)}`.slice(0, 36);
}

function urlBaseBucket() {
  const bucket = String(APPWRITE?.bucket || '');
  if (!bucket || !APPWRITE?.endpoint || !APPWRITE?.proyecto) return '';
  return `${String(APPWRITE.endpoint).replace(/\/+$/, '')}/storage/buckets/${encodeURIComponent(bucket)}/files`;
}

/** URL pública del catálogo en Appwrite, con sello para saltar caché. */
export function urlCatalogoPublico(sello = Date.now()) {
  const base = urlBaseBucket();
  if (!base) return '';
  return `${base}/${ARCHIVO_CATALOGO}/view?project=${encodeURIComponent(APPWRITE.proyecto)}&cb=${encodeURIComponent(String(sello))}`;
}

/** URL pública de una foto del inmueble en Appwrite. */
export function urlFotoPublica(ref, archivo) {
  const base = urlBaseBucket();
  if (!base || !ref || !archivo) return '';
  const sello = versionPublica > 0 ? `&v=${versionPublica}` : '';
  return `${base}/${encodeURIComponent(idFotoPublica(ref, archivo))}/view?project=${encodeURIComponent(APPWRITE.proyecto)}${sello}`;
}

export function versionCatalogo() {
  return versionPublica;
}

function leerCatalogo(datos) {
  if (!datos || !Array.isArray(datos.inmuebles)) return null;
  versionPublica = Number(datos.version) || 0;
  return datos.inmuebles;
}

async function bajarJson(url) {
  const respuesta = await fetch(url, { cache: 'no-store' });
  if (!respuesta.ok) return null;
  return respuesta.json();
}

export async function cargarInmuebles(respaldo = [], ruta = null) {
  if (typeof fetch !== 'function' || typeof document === 'undefined') return respaldo;
  // 1) Espejo público de Appwrite: al instante, sin esperar a Pages.
  const viva = urlCatalogoPublico();
  if (viva) {
    try {
      const datos = leerCatalogo(await bajarJson(viva));
      if (datos) return datos;
    } catch {
      // cae al JSON del propio sitio
    }
  }
  // 2) JSON del sitio, relativo al módulo para que sirva desde cualquier ruta.
  try {
    const url = ruta
      ? new URL(ruta, document.baseURI)
      : new URL('../../datos/inmuebles.json', import.meta.url);
    const datos = leerCatalogo(await bajarJson(url));
    if (datos) return datos;
  } catch {
    // usa el respaldo que trae la página
  }
  return respaldo;
}

// Si una foto estática aún no existe (propiedad recién creada), cae a la copia
// pública de Appwrite sin esperar a que GitHub Pages regenere el sitio.
if (typeof document !== 'undefined') {
  document.addEventListener('error', (evento) => {
    const img = evento.target;
    if (!img || img.tagName !== 'IMG' || img.dataset.respaldoHecho === '1') return;
    const respaldo = img.getAttribute('data-respaldo') || '';
    if (!respaldo) return;
    img.dataset.respaldoHecho = '1';
    const picture = img.parentElement && img.parentElement.tagName === 'PICTURE' ? img.parentElement : null;
    if (picture) {
      for (const fuente of picture.querySelectorAll('source')) fuente.remove();
    }
    img.removeAttribute('srcset');
    img.src = respaldo;
  }, true);
}
