// Página de barrio en vivo: vuelve a pintar las tarjetas con el catálogo del
// panel para que un alta, una baja o un cambio de precio se vean al instante.
import { cargarInmuebles } from './datos-vivos.mjs';
import { disponibles } from './filtros.mjs';
import { slugBarrio } from './formato.mjs';
import { escaparAtributo, escaparHtml } from './html.mjs';
import { iniciarCarruseles, tarjetaHTML } from './tarjeta.mjs';

async function iniciarBarrioVivo() {
  const seccion = document.querySelector('[data-barrio]');
  const caja = document.querySelector('[data-barrio-lista]');
  const cuenta = document.querySelector('[data-barrio-cuenta]');
  if (!seccion || !caja) return;
  const slug = seccion.getAttribute('data-barrio') || '';
  const nombre = seccion.getAttribute('data-barrio-nombre') || '';
  const municipio = seccion.getAttribute('data-barrio-municipio') || '';
  if (!slug) return;

  let catalogo = [];
  try {
    catalogo = await cargarInmuebles([]);
  } catch {
    return;
  }
  if (!Array.isArray(catalogo) || catalogo.length === 0) return;

  const propias = disponibles(catalogo)
    .filter((inmueble) => slugBarrio(inmueble.zona || inmueble.municipio) === slug)
    .sort((a, b) => (Date.parse(String(b.alta || '')) || 0) - (Date.parse(String(a.alta || '')) || 0));

  caja.innerHTML = propias.length > 0
    ? propias.map((inmueble) => tarjetaHTML(inmueble, { base: '../', carrusel: true })).join('\n')
    : `<p class="sin-resultados">Ahora mismo no hay propiedades publicadas en ${escaparHtml(nombre)}. <a href="../catalogo.html">Ver todo el catálogo</a>.</p>`;
  iniciarCarruseles(caja);

  if (cuenta) {
    const total = propias.length;
    const texto = total === 1 ? '1 propiedad publicada' : `${total} propiedades publicadas`;
    const zona = propias[0]?.municipio || municipio;
    cuenta.innerHTML = `${escaparHtml(texto)}${zona ? ` · Municipio ${escaparHtml(zona)}` : ''} · <a href="../catalogo.html?zona=${escaparAtributo(encodeURIComponent(nombre))}">ver en el catálogo</a>`;
  }
}

iniciarBarrioVivo().catch(() => {});
