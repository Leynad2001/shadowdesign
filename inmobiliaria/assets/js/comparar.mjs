// Página de comparación: lee los IDs de la URL o de la lista guardada.
import { disponibles } from './filtros.mjs';
import { formatearPrecio, idPublico, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml } from './html.mjs';
import { CLAVE_COMPARAR, leerLista } from './favoritos.mjs';

function datosDe(inmueble) {
  const precio = Number(inmueble.precio);
  const metros = Number(inmueble.metros);
  const porMetro = Number.isFinite(precio) && Number.isFinite(metros) && metros > 0
    ? Math.round(precio / metros)
    : null;
  return { precio, porMetro };
}

function fila(rotulo, celdas) {
  return `<tr><th scope="row">${escaparHtml(rotulo)}</th>${celdas.map((c) => `<td>${c}</td>`).join('')}</tr>`;
}

export function iniciarComparar() {
  const contenedor = document.getElementById('comparar-tabla');
  const vacio = document.getElementById('comparar-vacio');
  if (!contenedor) return;

  const params = new URLSearchParams(location.search);
  const desdeUrl = (params.get('ids') || '').split(',').map((x) => x.trim()).filter(Boolean);
  const ids = desdeUrl.length > 0 ? desdeUrl : leerLista(CLAVE_COMPARAR);
  const todos = disponibles(globalThis.INMUEBLES || []);
  const elegidos = todos.filter((i) => ids.includes(idPublico(i.ref)));

  document.getElementById('comparar-limpiar')?.addEventListener('click', () => {
    contenedor.innerHTML = '';
    if (vacio) vacio.hidden = false;
    const boton = document.getElementById('comparar-limpiar');
    if (boton) boton.hidden = true;
  });

  if (elegidos.length === 0) {
    if (vacio) vacio.hidden = false;
    return;
  }

  if (vacio) vacio.hidden = true;

  const cabecera = elegidos.map((i) => {
    const { precio, porMetro } = datosDe(i);
    return `<th scope="col">
      <a href="./inmueble/${escaparAtributo(slugDe(i))}.html">${escaparHtml(i.titulo)}</a>
      <span class="comparar__id">ID ${escaparHtml(idPublico(i.ref))}</span>
      <span class="comparar__precio">${escaparHtml(formatearPrecio(precio))}${i.operacion === 'alquiler' ? ' /mes' : ''}</span>
      ${porMetro ? `<span class="comparar__metro">${escaparHtml(formatearPrecio(porMetro))} / m²</span>` : ''}
    </th>`;
  }).join('');

  const caracteristicas = elegidos.map((i) => (Array.isArray(i.caracteristicas) ? i.caracteristicas : []));

  const filas = [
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

  contenedor.innerHTML = `<thead><tr><th scope="col"></th>${cabecera}</tr></thead>
    <tbody>${filas}</tbody>`;

  const limpiar = document.getElementById('comparar-limpiar');
  if (limpiar) limpiar.hidden = false;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciarComparar, { once: true });
} else {
  iniciarComparar();
}
