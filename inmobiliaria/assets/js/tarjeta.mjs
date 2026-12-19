// Tarjeta de un inmueble para la portada y el catálogo.
import { formatearPrecio, haceCuanto, idPublico, plural, slugDe } from './formato.mjs';
import { escaparAtributo, escaparHtml, marcadorFoto, variante640 } from './html.mjs';
import { icono } from './iconos.mjs';
import { urlFotoPublica, versionCatalogo } from './datos-vivos.mjs';

const ETIQUETAS = { reservado: 'Reservado' };

// Icono relleno de WhatsApp (mismo trazo que el botón flotante).
const SVG_WHATSAPP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm0 18.15c-1.54 0-3.04-.41-4.35-1.19l-.31-.18-3.12.82.83-3.04-.2-.32a8.2 8.2 0 0 1-1.26-4.33c0-4.54 3.7-8.23 8.24-8.23 4.54 0 8.23 3.69 8.23 8.23 0 4.54-3.69 8.24-8.23 8.24z"/><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51-.17-.01-.37-.01-.57-.01-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.87 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z"/></svg>';

// Número de WhatsApp para el botón de la tarjeta: primero el de las opciones,
// luego el <body data-whatsapp="..."> y, como último recurso, el primer enlace
// wa.me de la página.
function resolverWhatsapp(valor) {
  const directo = String(valor ?? '').replace(/\D/g, '');
  if (directo) return directo;
  if (typeof document === 'undefined') return '';
  const cuerpo = document.body;
  const datos = cuerpo && cuerpo.dataset ? cuerpo.dataset : {};
  const delBody = String(datos.whatsapp || datos.wa || '').replace(/\D/g, '');
  if (delBody) return delBody;
  const enlace = document.querySelector('a[href*="wa.me/"]');
  const coincidencia = enlace ? String(enlace.getAttribute('href') || '').match(/wa\.me\/(\d+)/) : null;
  return coincidencia ? coincidencia[1] : '';
}

function urlWhatsapp(numero, inmueble = {}) {
  const mensaje = `Hola, me interesa la propiedad con ID ${idPublico(inmueble.ref)} (${inmueble.titulo || ''}, ${inmueble.zona || ''}). ¿Sigue disponible?`;
  return `https://wa.me/${encodeURIComponent(String(numero))}?text=${encodeURIComponent(mensaje)}`;
}

export function tarjetaHTML(inmueble = {}, opciones = {}) {
  const ref = inmueble.ref || '';
  const base = typeof opciones.base === 'string' ? opciones.base : './';
  const url = `${base}inmueble/${slugDe(inmueble)}.html`;
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];

  const viva = versionCatalogo() > 0;
  const estatica640 = `${base}fotos/${escaparAtributo(ref)}/${escaparAtributo(variante640(fotos[0] || ''))}`;
  const publica640 = fotos.length > 0 ? urlFotoPublica(ref, variante640(fotos[0])) : '';
  const usarViva = viva && Boolean(publica640);
  const srcFoto = usarViva ? publica640 : estatica640;
  const respaldoFoto = usarViva ? estatica640 : publica640;
  const foto = fotos.length > 0
    ? `<img src="${escaparAtributo(srcFoto)}"${respaldoFoto ? ` data-respaldo="${escaparAtributo(respaldoFoto)}"` : ''} alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" width="640" height="480">`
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

  const numeroWhatsapp = String(inmueble.whatsapp || '').replace(/\D/g, '') || resolverWhatsapp(opciones.whatsapp);
  const botonWhatsapp = numeroWhatsapp
    ? `
  <a class="tarjeta__whatsapp" href="${escaparAtributo(urlWhatsapp(numeroWhatsapp, inmueble))}" target="_blank" rel="noopener noreferrer" aria-label="${escaparAtributo(`Preguntar por WhatsApp por ${inmueble.titulo || 'esta propiedad'} (ID ${idPublico(ref)})`)}" title="Preguntar por WhatsApp">${SVG_WHATSAPP}</a>`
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

  const urlsEstaticas = fotos.map((f) => `${base}fotos/${escaparAtributo(ref)}/${escaparAtributo(variante640(f))}`);
  const urlsPublicas = fotos.map((f) => urlFotoPublica(ref, variante640(f)));
  const urls = usarViva ? urlsPublicas : urlsEstaticas;
  const respaldos = usarViva ? urlsEstaticas : urlsPublicas;
  const conCarrusel = opciones.carrusel === true && urls.length > 1;
  const controles = conCarrusel
    ? `<div class="tarjeta__media" data-carrusel data-fotos="${escaparAtributo(JSON.stringify(urls))}" data-respaldos="${escaparAtributo(JSON.stringify(respaldos))}">
    <a class="tarjeta__enlace tarjeta__enlace--foto" href="${escaparAtributo(url)}">
      <div class="tarjeta__foto">${foto}<span class="etiqueta etiqueta--operacion">${operacion}</span>${etiqueta}${nueva}</div>
    </a>
    <button type="button" class="foto-flecha foto-flecha--prev" aria-label="Foto anterior"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button type="button" class="foto-flecha foto-flecha--next" aria-label="Foto siguiente"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9.5 5 16 12l-6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <span class="foto-cuenta" aria-live="polite">1/${urls.length}</span>${botonWhatsapp}
  </div>`
    : `<div class="tarjeta__media">
    <a class="tarjeta__enlace tarjeta__enlace--foto" href="${escaparAtributo(url)}">
      <div class="tarjeta__foto">${foto}<span class="etiqueta etiqueta--operacion">${operacion}</span>${etiqueta}${nueva}</div>
    </a>${botonWhatsapp}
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
    let respaldos = [];
    try {
      urls = JSON.parse(media.getAttribute('data-fotos') || '[]');
      respaldos = JSON.parse(media.getAttribute('data-respaldos') || '[]');
    } catch {
      continue;
    }
    if (!Array.isArray(urls) || urls.length < 2) continue;

    const img = media.querySelector('.tarjeta__foto img');
    const cuenta = media.querySelector('.foto-cuenta');
    if (!img) continue;

    let indice = 0;
    const pintar = () => {
      img.dataset.respaldoHecho = '';
      img.setAttribute('data-respaldo', respaldos[indice] || '');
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
