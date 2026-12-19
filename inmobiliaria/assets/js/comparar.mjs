// Página de comparación: lee los IDs de la URL o de la lista guardada.
import { disponibles } from './filtros.mjs';
import { formatearPrecio, idPublico, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml } from './html.mjs';
import { CLAVE_COMPARAR, leerLista } from './favoritos.mjs';
import { cargarInmuebles } from './datos-vivos.mjs';

// Puntos que aporta cada extra. El total se limita a 30.
const EXTRAS = [
  [/piscina/i, 10],
  [/terraza/i, 6],
  [/balc[oó]n/i, 5],
  [/patio|solar/i, 5],
  [/jard[ií]n|huerto/i, 6],
  [/parque|garaje|garage|estacion/i, 8],
  [/amuebl/i, 7],
  [/cerca del mar|vista al mar|frente al mar/i, 8],
  [/agua/i, 4],
  [/seguridad|vigilancia/i, 5],
  [/ascensor/i, 5]
];

const ETIQUETAS_NIVEL = { alto: 'Alto', medio: 'Medio', basico: 'Básico' };

/** Nivel orientativo: metros 35, cuartos 20, baños 15 y extras hasta 30. */
export function nivelDe(inmueble) {
  const metros = Number(inmueble.metros) || 0;
  const cuartos = Number(inmueble.habitaciones) || 0;
  const banos = Number(inmueble.banos) || 0;
  const texto = Array.isArray(inmueble.caracteristicas) ? inmueble.caracteristicas.join(' ') : '';

  let extras = 0;
  for (const [patron, puntos] of EXTRAS) {
    if (patron.test(texto)) extras += puntos;
  }
  extras = Math.min(extras, 30);

  const puntos = Math.round(
    (Math.min(metros, 200) / 200) * 35 +
    (Math.min(cuartos, 4) / 4) * 20 +
    (Math.min(banos, 3) / 3) * 15 +
    extras
  );

  const nivel = puntos >= 70 ? 'alto' : puntos >= 45 ? 'medio' : 'basico';
  return { puntos, nivel, etiqueta: ETIQUETAS_NIVEL[nivel] };
}

function datosDe(inmueble) {
  const precio = Number(inmueble.precio);
  const metros = Number(inmueble.metros);
  const porMetro = Number.isFinite(precio) && Number.isFinite(metros) && metros > 0
    ? Math.round(precio / metros)
    : null;
  return { precio, porMetro };
}

function fila(rotulo, celdas, clase = '') {
  const atributo = clase ? ` class="${clase}"` : '';
  return `<tr${atributo}><th scope="row">${escaparHtml(rotulo)}</th>${celdas.map((c) => `<td>${c}</td>`).join('')}</tr>`;
}

function precioTexto(inmueble) {
  const { precio } = datosDe(inmueble);
  if (!Number.isFinite(precio)) return '—';
  return `${escaparHtml(formatearPrecio(precio))}${inmueble.operacion === 'alquiler' ? ' <span class="comparar__al-mes">al mes</span>' : ''}`;
}

function metroTexto(inmueble) {
  const { porMetro } = datosDe(inmueble);
  if (porMetro === null) return '—';
  return `${escaparHtml(formatearPrecio(porMetro))} / m²${inmueble.operacion === 'alquiler' ? ' al mes' : ''}`;
}

function nivelTexto(inmueble) {
  const { puntos, nivel, etiqueta } = nivelDe(inmueble);
  return `<span class="nivel nivel--${nivel}">${escaparHtml(etiqueta)}</span> <span class="comparar__puntos">${puntos}/100</span>`;
}

export async function iniciarComparar() {
  const contenedor = document.getElementById('comparar-tabla');
  const vacio = document.getElementById('comparar-vacio');
  const nota = document.getElementById('comparar-nota');
  if (!contenedor) return;

  const params = new URLSearchParams(location.search);
  const desdeUrl = (params.get('ids') || '').split(',').map((x) => x.trim()).filter(Boolean);
  const ids = desdeUrl.length > 0 ? desdeUrl : leerLista(CLAVE_COMPARAR);
  const catalogo = await cargarInmuebles(Array.isArray(globalThis.INMUEBLES) ? globalThis.INMUEBLES : []);
  const todos = disponibles(catalogo);
  const porId = new Map(todos.map((i) => [idPublico(i.ref), i]));
  const elegidos = ids.map((id) => porId.get(id)).filter(Boolean);

  document.getElementById('comparar-limpiar')?.addEventListener('click', () => {
    contenedor.innerHTML = '';
    if (vacio) vacio.hidden = false;
    if (nota) nota.hidden = true;
    const boton = document.getElementById('comparar-limpiar');
    if (boton) boton.hidden = true;
  });

  if (elegidos.length === 0) {
    if (vacio) vacio.hidden = false;
    if (nota) nota.hidden = true;
    return;
  }

  if (vacio) vacio.hidden = true;

  const cabecera = elegidos.map((i) => `<th scope="col">
      <a href="./inmueble/${escaparAtributo(slugDe(i))}.html">${escaparHtml(i.titulo)}</a>
    </th>`).join('');

  const caracteristicas = elegidos.map((i) => (Array.isArray(i.caracteristicas) ? i.caracteristicas : []));

  const filas = [
    fila('Nivel', elegidos.map(nivelTexto), 'comparar__fila-nivel'),
    fila('Precio', elegidos.map(precioTexto), 'comparar__fila-precio'),
    fila('Precio por m²', elegidos.map(metroTexto)),
    fila('ID', elegidos.map((i) => escaparHtml(idPublico(i.ref)))),
    fila('Operación', elegidos.map((i) => escaparHtml(i.operacion || ''))),
    fila('Tipo', elegidos.map((i) => escaparHtml(i.tipo || ''))),
    fila('Zona', elegidos.map((i) => escaparHtml(i.zona || ''))),
    fila('Municipio', elegidos.map((i) => escaparHtml(i.municipio || ''))),
    fila('Cuartos', elegidos.map((i) => escaparHtml(i.habitaciones ?? '—'))),
    fila('Baños', elegidos.map((i) => escaparHtml(i.banos ?? '—'))),
    fila('Metros', elegidos.map((i) => escaparHtml(i.metros ? `${i.metros} m²` : '—'))),
    fila('Plantas', elegidos.map((i) => escaparHtml(i.plantas || '—'))),
    fila('Características', caracteristicas.map((lista) => (lista.length
      ? `<ul class="comparar__lista">${lista.map((c) => `<li>${escaparHtml(c)}</li>`).join('')}</ul>`
      : '—')))
  ].join('');

  contenedor.innerHTML = `<thead><tr><th scope="col"><span class="visualmente-oculto">Dato</span></th>${cabecera}</tr></thead>
    <tbody>${filas}</tbody>`;

  if (nota) nota.hidden = false;

  const limpiar = document.getElementById('comparar-limpiar');
  if (limpiar) limpiar.hidden = false;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarComparar, { once: true });
  } else {
    iniciarComparar();
  }
}
