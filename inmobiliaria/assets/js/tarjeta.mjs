// Tarjeta de un inmueble para la portada y el catálogo.
import { formatearPrecio, haceCuanto, idPublico, plural, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml, marcadorFoto, variante640 } from './html.mjs';
import { icono } from './iconos.mjs';

const ETIQUETAS = { reservado: 'Reservado' };

export function tarjetaHTML(inmueble = {}, opciones = {}) {
  const ref = inmueble.ref || '';
  const base = typeof opciones.base === 'string' ? opciones.base : './';
  const url = `${base}inmueble/${slugDe(inmueble)}.html`;
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];

  const foto = fotos.length > 0
    ? `<img src="${base}fotos/${escaparAtributo(ref)}/${escaparAtributo(variante640(fotos[0]))}" alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" width="640" height="480">`
    : marcadorFoto(inmueble);

  const etiqueta = ETIQUETAS[inmueble.estado]
    ? `<span class="etiqueta etiqueta--${escaparAtributo(inmueble.estado)}">${escaparHtml(ETIQUETAS[inmueble.estado])}</span>`
    : '';
  const nueva = opciones.nuevo === true && !etiqueta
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
  const operacion = inmueble.operacion === 'alquiler' ? 'Alquiler' : 'Venta';
  const amueblado = (Array.isArray(inmueble.caracteristicas) ? inmueble.caracteristicas : []).some((c) => /amuebl/i.test(String(c)))
    ? 'Amueblado'
    : '';
  const extra = amueblado;

  const datos = [
    inmueble.habitaciones ? ['cama', plural(inmueble.habitaciones, 'cuarto', 'cuartos')] : null,
    inmueble.banos ? ['bano', plural(inmueble.banos, 'baño', 'baños')] : null,
    inmueble.metros ? ['metros', plural(inmueble.metros, 'm²', 'm²')] : null
  ].filter(Boolean).map(([nombre, texto]) => `<li>${icono(nombre)}${escaparHtml(texto)}</li>`).join('');

  const zona = [...new Set([inmueble.zona, inmueble.municipio].filter(Boolean))].join(', ');
  const edad = haceCuanto(inmueble.alta);

  const precio = Number.isFinite(Number(inmueble.precio)) && inmueble.precio !== null && inmueble.precio !== ''
    ? escaparHtml(formatearPrecio(inmueble.precio)) + periodo
    : 'Precio a consultar';

  const urls = fotos.map((f) => `${base}fotos/${escaparAtributo(ref)}/${escaparAtributo(variante640(f))}`);
  const conCarrusel = opciones.carrusel === true && urls.length > 1;
  const controles = conCarrusel
    ? `<div class="tarjeta__media" data-carrusel data-fotos="${escaparAtributo(JSON.stringify(urls))}">
    <a class="tarjeta__enlace tarjeta__enlace--foto" href="${escaparAtributo(url)}">
      <div class="tarjeta__foto">${foto}<span class="etiqueta etiqueta--operacion">${operacion}</span>${etiqueta}${nueva}</div>
    </a>
    <button type="button" class="foto-flecha foto-flecha--prev" aria-label="Foto anterior"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button type="button" class="foto-flecha foto-flecha--next" aria-label="Foto siguiente"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9.5 5 16 12l-6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <span class="foto-cuenta" aria-live="polite">1/${urls.length}</span>
  </div>`
    : `<div class="tarjeta__media">
    <a class="tarjeta__enlace tarjeta__enlace--foto" href="${escaparAtributo(url)}">
      <div class="tarjeta__foto">${foto}<span class="etiqueta etiqueta--operacion">${operacion}</span>${etiqueta}${nueva}</div>
    </a>
  </div>`;

  return `<article class="tarjeta" data-reveal>
  ${controles}
  <a class="tarjeta__enlace" href="${escaparAtributo(url)}">
    <div class="tarjeta__cuerpo">
      <p class="tarjeta__precio">${precio}<span class="tarjeta__operacion">${operacion}</span></p>
      <p class="tarjeta__ref">ID ${escaparHtml(idPublico(ref))}</p>
      <h3 class="tarjeta__titulo">${escaparHtml(inmueble.titulo)}</h3>
      <p class="tarjeta__zona">${icono('pin')}<span>${escaparHtml(zona)}</span></p>
      <ul class="tarjeta__datos">${datos}</ul>
      <div class="tarjeta__pie"><span>Ver ficha →</span>${extra ? `<span>${escaparHtml(extra)}</span>` : ''}${edad ? `<span class="tarjeta__edad">${escaparHtml(edad)}</span>` : ''}</div>
    </div>
  </a>${acciones}
</article>`;
}

/** Activa las flechas de las tarjetas con varias fotos. */
export function iniciarCarruseles(raiz = document) {
  for (const media of raiz.querySelectorAll('[data-carrusel]')) {
    let urls = [];
    try {
      urls = JSON.parse(media.getAttribute('data-fotos') || '[]');
    } catch {
      continue;
    }
    if (!Array.isArray(urls) || urls.length < 2) continue;

    const img = media.querySelector('.tarjeta__foto img');
    const cuenta = media.querySelector('.foto-cuenta');
    if (!img) continue;

    let indice = 0;
    const pintar = () => {
      img.src = urls[indice];
      if (cuenta) cuenta.textContent = `${indice + 1}/${urls.length}`;
    };

    media.querySelector('.foto-flecha--prev')?.addEventListener('click', () => {
      indice = (indice - 1 + urls.length) % urls.length;
      pintar();
    });
    media.querySelector('.foto-flecha--next')?.addEventListener('click', () => {
      indice = (indice + 1) % urls.length;
      pintar();
    });
  }
}
