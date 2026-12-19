// Ficha instantánea: pinta la ficha con el catálogo vivo de Appwrite. En una
// ficha ya publicada sustituye el contenido principal sin recargar la página;
// en la 404 (propiedad recién creada) escribe la ficha completa.
import { cargarInmuebles, urlFotoPublica, versionCatalogo } from './datos-vivos.mjs';
import { slugDe } from './formato.mjs';
import { fichaHTML } from './ficha-render.mjs';
import { SITIO } from './sitio-config.mjs';

const ESTADOS_VISIBLES = new Set(['disponible', 'reservado']);

function slugDeLaRuta() {
  const coincidencia = /\/inmueble\/([^/]+)\.html$/i.exec(location.pathname);
  if (!coincidencia) return '';
  try {
    return decodeURIComponent(coincidencia[1]);
  } catch {
    return coincidencia[1];
  }
}

function visible(inmueble) {
  return Boolean(inmueble) && ESTADOS_VISIBLES.has(String(inmueble.estado || '').toLowerCase());
}

function htmlDe(inmueble, lista) {
  return fichaHTML(inmueble, SITIO, lista, {
    fotoUrl: (archivo, ref) => urlFotoPublica(ref || inmueble.ref, archivo)
  });
}

function metaClave(meta) {
  const clave = meta.getAttribute('name') || meta.getAttribute('property');
  return clave ? `${meta.hasAttribute('name') ? 'name' : 'property'}:${clave}` : '';
}

function actualizarCabecera(doc) {
  document.title = doc.title;
  const metas = new Map(
    [...document.head.querySelectorAll('meta[name], meta[property]')].map((m) => [metaClave(m), m])
  );
  for (const meta of doc.head.querySelectorAll('meta[name], meta[property]')) {
    const clave = metaClave(meta);
    if (!clave) continue;
    const actual = metas.get(clave);
    if (actual) actual.setAttribute('content', meta.getAttribute('content') || '');
    else document.head.append(document.importNode(meta, true));
  }
  const canonicalNueva = doc.head.querySelector('link[rel="canonical"]');
  const canonical = document.head.querySelector('link[rel="canonical"]');
  if (canonicalNueva && canonical) canonical.setAttribute('href', canonicalNueva.getAttribute('href') || '');
  const scriptsActuales = [...document.head.querySelectorAll('script[type="application/ld+json"]')];
  const scriptsNuevos = [...doc.head.querySelectorAll('script[type="application/ld+json"]')];
  scriptsActuales.forEach((s) => s.remove());
  for (const s of scriptsNuevos) document.head.append(document.importNode(s, true));
}

function avisoNoDisponible(raiz) {
  raiz.innerHTML = `
    <nav class="migas" aria-label="Migas de pan"><a href="../index.html">Inicio</a> &rsaquo; <a href="../catalogo.html">Catálogo</a></nav>
    <div class="ficha-cabeza">
      <h1 class="ficha-titulo">Propiedad no disponible</h1>
      <p>Esta propiedad no está en el catálogo o fue retirada. Puede ver las propiedades disponibles en <a href="../catalogo.html">el catálogo</a>.</p>
    </div>`;
  raiz.removeAttribute('data-ficha');
  raiz.removeAttribute('data-ref');
  raiz.removeAttribute('data-id');
  raiz.removeAttribute('data-titulo');
  document.title = 'Propiedad no disponible | Casa a la Vista';
}

/**
 * En una ficha estática ya publicada: busca el inmueble en el catálogo vivo y
 * sustituye el contenido de <main> por la versión al día (o avisa si ya no está).
 * Devuelve true si cambió la página.
 */
export async function actualizarFichaViva(raiz) {
  if (!raiz) return false;
  let lista = [];
  try {
    lista = await cargarInmuebles([]);
  } catch {
    lista = [];
  }
  // Si no hay catálogo vivo (falló Appwrite y solo hay copia estática), se deja
  // la ficha publicada tal cual: sus fotos y datos locales siguen funcionando.
  if (!Array.isArray(lista) || lista.length === 0 || versionCatalogo() <= 0) return false;

  const ref = raiz.getAttribute('data-ref') || '';
  const inmueble = (ref ? lista.find((item) => item && item.ref === ref) : null)
    || lista.find((item) => item && slugDe(item) === slugDeLaRuta());

  if (!visible(inmueble)) {
    avisoNoDisponible(raiz);
    return true;
  }

  const doc = new DOMParser().parseFromString(htmlDe(inmueble, lista), 'text/html');
  const mainNuevo = doc.querySelector('main');
  if (!mainNuevo) return false;

  actualizarCabecera(doc);
  const cintaVieja = document.querySelector('.barra-superior');
  const cintaNueva = doc.querySelector('.barra-superior');
  if (cintaVieja && cintaNueva) cintaVieja.replaceWith(document.importNode(cintaNueva, true));
  raiz.replaceWith(document.importNode(mainNuevo, true));
  return true;
}

/** En la 404: escribe la ficha completa si el inmueble existe y está publicado. */
export async function iniciarFichaViva() {
  const slug = slugDeLaRuta();
  if (!slug) return false;
  if (document.querySelector('[data-ficha]')) return false;
  let lista = [];
  try {
    lista = await cargarInmuebles([]);
  } catch {
    lista = [];
  }
  const inmueble = lista.find((item) => item && slugDe(item) === slug);
  if (!visible(inmueble)) {
    document.dispatchEvent(new CustomEvent('ficha-viva:no-encontrada'));
    return false;
  }
  const html = htmlDe(inmueble, lista);
  document.open();
  document.write(html);
  document.close();
  return true;
}

if (typeof document !== 'undefined' && !document.querySelector('[data-ficha]')) {
  iniciarFichaViva().catch(() => {
    document.dispatchEvent(new CustomEvent('ficha-viva:no-encontrada'));
  });
}
