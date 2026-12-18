// Barra de comparación compartida por todas las páginas.
// El estado vive en localStorage (ver favoritos.mjs); aquí solo se muestra.
import { CLAVE_COMPARAR, leerLista, vaciarComparar } from './favoritos.mjs';

const BASE_COMPARAR = '../../comparar.html';

export function textoComparacion(cantidad) {
  const numero = Math.max(0, Number(cantidad) || 0);
  return numero === 1 ? '1 propiedad en comparación' : `${numero} propiedades en comparación`;
}

/** URL absoluta del comparador; funciona en la raíz y en /inmueble o /barrio. */
export function urlComparacion(ids = [], base = BASE_COMPARAR) {
  const lista = (Array.isArray(ids) ? ids : []).map(String).filter(Boolean);
  const url = new URL(base, import.meta.url);
  if (lista.length > 0) url.searchParams.set('ids', lista.join(','));
  return url.href;
}

function crearBarra() {
  let barra = document.getElementById('barra-comparar');
  if (barra) return barra;

  barra = document.createElement('div');
  barra.id = 'barra-comparar';
  barra.className = 'barra-comparar';
  barra.setAttribute('role', 'region');
  barra.setAttribute('aria-label', 'Propiedades en comparación');
  barra.hidden = true;
  barra.innerHTML = '<span class="barra-comparar__texto" role="status" aria-live="polite"></span>'
    + `<a class="btn" id="barra-comparar-ir" href="${urlComparacion([])}">Ver comparación</a>`
    + '<button type="button" class="barra-comparar__vaciar" id="barra-comparar-vaciar">Vaciar</button>';
  document.body.append(barra);

  barra.querySelector('#barra-comparar-vaciar')?.addEventListener('click', () => {
    vaciarComparar();
    actualizarBarraComparar();
    document.dispatchEvent(new CustomEvent('sd:comparar', { detail: { lista: [] } }));
  });

  return barra;
}

/** Pinta la barra con la lista guardada y devuelve los IDs. */
export function actualizarBarraComparar(almacen = globalThis.localStorage) {
  if (typeof document === 'undefined') return [];
  const lista = leerLista(CLAVE_COMPARAR, almacen);
  const barra = crearBarra();
  barra.hidden = lista.length === 0;
  if (lista.length === 0) return lista;

  const texto = barra.querySelector('.barra-comparar__texto');
  if (texto) texto.textContent = textoComparacion(lista.length);

  const enlace = barra.querySelector('#barra-comparar-ir');
  if (enlace) {
    enlace.href = urlComparacion(lista);
    enlace.setAttribute('aria-label', `Ver comparación de ${lista.length === 1 ? '1 propiedad' : `${lista.length} propiedades`}`);
  }

  return lista;
}

/** Arranca la barra en cualquier página. La llama nav.mjs. */
export function iniciarBarraComparar() {
  if (typeof document === 'undefined') return;
  actualizarBarraComparar();
  document.addEventListener('sd:comparar', () => actualizarBarraComparar());
  globalThis.addEventListener('storage', (evento) => {
    if (evento.key === CLAVE_COMPARAR) actualizarBarraComparar();
  });
}
