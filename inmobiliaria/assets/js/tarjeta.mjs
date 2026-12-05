// Tarjeta de un inmueble para la portada y el catálogo.
import { formatearPrecio, idPublico, plural, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml, marcadorFoto, variante640 } from './html.mjs';
import { icono } from './iconos.mjs';

const ETIQUETAS = { reservado: 'Reservado' };

export function tarjetaHTML(inmueble = {}, opciones = {}) {
  const ref = inmueble.ref || '';
  const url = `./inmueble/${slugDe(inmueble)}.html`;
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];

  const foto = fotos.length > 0
    ? `<img src="./fotos/${escaparAtributo(ref)}/${escaparAtributo(variante640(fotos[0]))}" alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" width="640" height="480">`
    : marcadorFoto(inmueble);

  const etiqueta = ETIQUETAS[inmueble.estado]
    ? `<span class="etiqueta etiqueta--${escaparAtributo(inmueble.estado)}">${escaparHtml(ETIQUETAS[inmueble.estado])}</span>`
    : '';
  const nueva = opciones.nuevo === true
    ? '<span class="etiqueta etiqueta--nuevo">Nuevo</span>'
    : '';

  const acciones = opciones.acciones === true
    ? `
  <div class="tarjeta__acciones">
    <button type="button" class="tarjeta__accion" data-favorito="${escaparAtributo(idPublico(ref))}" aria-pressed="false">${icono('corazon')}<span class="btn__texto">Guardar</span></button>
    <button type="button" class="tarjeta__accion" data-comparar="${escaparAtributo(idPublico(ref))}" aria-pressed="false">${icono('comparar')}<span class="btn__texto">Comparar</span></button>
  </div>`
    : '';

  const periodo = inmueble.operacion === 'alquiler' ? ' <span class="tarjeta__periodo">/mes</span>' : '';

  const datos = [
    inmueble.habitaciones ? ['cama', plural(inmueble.habitaciones, 'cuarto', 'cuartos')] : null,
    inmueble.banos ? ['bano', plural(inmueble.banos, 'baño', 'baños')] : null,
    inmueble.metros ? ['metros', plural(inmueble.metros, 'm²', 'm²')] : null
  ].filter(Boolean).map(([nombre, texto]) => `<li>${icono(nombre)}${escaparHtml(texto)}</li>`).join('');

  const zona = [...new Set([inmueble.zona, inmueble.municipio].filter(Boolean))].join(', ');

  const precio = Number.isFinite(Number(inmueble.precio)) && inmueble.precio !== null && inmueble.precio !== ''
    ? escaparHtml(formatearPrecio(inmueble.precio)) + periodo
    : 'Precio a consultar';

  return `<article class="tarjeta">
  <a class="tarjeta__enlace" href="${escaparAtributo(url)}">
    <div class="tarjeta__foto">${foto}${etiqueta}${nueva}</div>
    <div class="tarjeta__cuerpo">
      <p class="tarjeta__precio">${precio}</p>
      <p class="tarjeta__ref">ID ${escaparHtml(idPublico(ref))}</p>
      <h3 class="tarjeta__titulo">${escaparHtml(inmueble.titulo)}</h3>
      <p class="tarjeta__zona">${escaparHtml(zona)}</p>
      <ul class="tarjeta__datos">${datos}</ul>
    </div>
  </a>${acciones}
</article>`;
}
