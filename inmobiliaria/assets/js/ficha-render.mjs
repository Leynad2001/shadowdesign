// Render HTML (sitemap, robots, ficha, plantilla)
import { esNuevo, formatearPrecio, haceCuanto, idPublico, plural, slugDe } from './formato.mjs';
import { ELECTRICIDAD } from './modelo.mjs';
import { icono, iconoCaracteristica } from './iconos.mjs';
import {
  escaparAtributo,
  escaparHtml,
  marcadorFoto,
  textoTipo,
  variante640
} from './html.mjs';

export { escaparHtml, textoTipo, variante640 };

export function formatearTelefono(numero) {
  const d = String(numero || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('53')) return `+53 ${d.slice(2, 6)} ${d.slice(6)}`;
  if (d.length === 11 && d.startsWith('53')) return `+53 ${d.slice(2, 6)} ${d.slice(6)}`;
  return d ? `+${d}` : '';
}

export function filaTelefono2(config = {}) {
  const d = String(config.telefono2 || '').replace(/\D/g, '');
  if (!d) return '';
  const visible = formatearTelefono(d);
  return `<li><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg><a href="https://wa.me/${d}">Tel. ${escaparHtml(visible)}</a></li>`;
}

function urlAbsoluta(sitio, ruta) {
  const base = String(sitio || '').replace(/\/+$/, '');
  return `${base}${ruta}`;
}

function extraerDominio(sitio) {
  try {
    const u = new URL(String(sitio || 'https://ejemplo.test'));
    return u.hostname || 'ejemplo.test';
  } catch {
    return 'ejemplo.test';
  }
}

const ETIQUETAS_ELECTRICIDAD = {
  estable: 'Estable en la zona',
  frecuentes: 'Cortes frecuentes',
  constantes: 'Apagones constantes',
  priorizado: 'Circuito priorizado'
};

const NOTAS_ELECTRICIDAD = {
  estable: 'En esta zona el servicio eléctrico se mantiene estable.',
  frecuentes: 'En esta zona son frecuentes los cortes de corriente.',
  constantes: 'En esta zona los apagones son constantes.',
  priorizado: 'Zona con prioridad de corriente ante los apagones.'
};

/** Una fila de la lista de servicios de la ficha. */
function servicio(nombreIcono, titulo, valor, estado) {
  return `<li class="servicio servicio--${estado}">${icono(nombreIcono)}<span><strong>${escaparHtml(titulo)}</strong><em>${escaparHtml(valor)}</em></span></li>`;
}

function bloqueFotos(inmueble, config, opciones = {}) {
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
  if (fotos.length === 0) {
    return { galeria: marcadorFoto(inmueble), ogImage: null };
  }
  const baseAbs = urlAbsoluta(config.sitio, `/fotos/${encodeURIComponent(inmueble.ref)}/`);
  // Rutas relativas: así la galería funciona en local y al publicar en GitHub Pages.
  const base = `../fotos/${encodeURIComponent(inmueble.ref)}/`;
  const fotoPublica = typeof opciones.fotoUrl === 'function' ? opciones.fotoUrl : null;
  const urlDe = (archivo) => (fotoPublica ? fotoPublica(archivo, inmueble.ref) : '') || `${base}${encodeURIComponent(archivo)}`;
  const ruta = (archivo) => escaparAtributo(urlDe(archivo));
  const rutaEstatica = (archivo) => escaparAtributo(`${base}${encodeURIComponent(archivo)}`);
  const respaldo = (archivo) => (fotoPublica ? ` data-respaldo="${rutaEstatica(archivo)}"` : '');
  const principal640 = variante640(fotos[0]);
  const respaldoPrincipal = `${baseAbs}${encodeURIComponent(principal640)}`;
  const ogImage = fotoPublica ? (fotoPublica(principal640, inmueble.ref) || respaldoPrincipal) : respaldoPrincipal;
  const lista = JSON.stringify(fotos.map((f) => urlDe(f)));
  const lista640 = JSON.stringify(fotos.map((f) => urlDe(variante640(f))));
  const listaEstatica = fotoPublica ? JSON.stringify(fotos.map((f) => `${base}${encodeURIComponent(f)}`)) : '';
  const lista640Estatica = fotoPublica ? JSON.stringify(fotos.map((f) => `${base}${encodeURIComponent(variante640(f))}`)) : '';
  const datosEstaticos = fotoPublica
    ? ` data-fotos-estaticas='${escaparAtributo(listaEstatica)}' data-fotos-640-estaticas='${escaparAtributo(lista640Estatica)}'`
    : '';
  const flechas = fotos.length > 1
    ? `
      <button class="galeria-flecha galeria-flecha--prev" type="button" data-galeria-prev aria-label="Foto anterior">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button class="galeria-flecha galeria-flecha--next" type="button" data-galeria-next aria-label="Foto siguiente">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9.5 5 16 12l-6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <span class="galeria-cuenta" data-galeria-cuenta aria-hidden="true">1 / ${fotos.length}</span>`
    : '';
  const thumbs = fotos.map((f, idx) => `
    <button type="button" class="thumb${idx === 0 ? ' es-activa' : ''}" data-galeria-thumb="${idx}" aria-label="Ver foto ${idx + 1}">
      <img src="${ruta(variante640(f))}"${respaldo(variante640(f))} alt="" loading="lazy" width="640" height="480">
    </button>`).join('');
  const galeria = `
    <div class="galeria-principal" data-galeria data-total="${fotos.length}" data-fotos='${escaparAtributo(lista)}' data-fotos-640='${escaparAtributo(lista640)}'${datosEstaticos} role="group" aria-label="Fotos de la propiedad" tabindex="0">
      <picture>
        <source media="(max-width: 620px)" srcset="${ruta(principal640)}">
        <img src="${ruta(fotos[0])}"${respaldo(fotos[0])} srcset="${ruta(principal640)} 640w, ${ruta(fotos[0])} 1200w" sizes="(max-width: 620px) 92vw, 960px" alt="${escaparAtributo(inmueble.titulo)} - foto 1" data-galeria-img decoding="async">
      </picture>
      ${flechas}
    </div>
    <div class="galeria-thumbs">${thumbs}</div>
  `;
  return { galeria, ogImage };
}

function escapeJS(str) {
  return String(str)
    .replace(/<\/script/gi, '<\\/script')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function jsonLd(objeto) {
  return `<script type="application/ld+json">${JSON.stringify(objeto)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')}</script>`;
}

function urlSegura(valor) {
  if (typeof valor !== 'string' || !valor.trim()) return null;
  try {
    const url = new URL(valor.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

function idYouTube(url) {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  if (host === 'youtu.be') return url.pathname.slice(1).split('/')[0] || '';
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') return url.searchParams.get('v') || '';
    const coincidencia = /^\/(?:embed|shorts)\/([^/?#]+)/.exec(url.pathname);
    return coincidencia ? coincidencia[1] : '';
  }
  return '';
}

function idVimeo(url) {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  if (host !== 'vimeo.com' && host !== 'player.vimeo.com') return '';
  const coincidencia = /^\/(?:video\/)?(\d+)/.exec(url.pathname);
  return coincidencia ? coincidencia[1] : '';
}

function bloqueMultimedia(inmueble) {
  const video = urlSegura(inmueble.video);
  const plano = urlSegura(inmueble.plano);
  if (!video && !plano) return '';
  const piezas = [];
  if (video) {
    const youtube = idYouTube(video);
    const vimeo = youtube ? '' : idVimeo(video);
    if (youtube) {
      piezas.push(`<figure class="ficha-video"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtube)}?rel=0" title="Video de la propiedad" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></figure>`);
    } else if (vimeo) {
      piezas.push(`<figure class="ficha-video"><iframe src="https://player.vimeo.com/video/${encodeURIComponent(vimeo)}" title="Video de la propiedad" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></figure>`);
    } else if (/\.(mp4|webm|ogv)$/i.test(video.pathname)) {
      piezas.push(`<figure class="ficha-video"><video controls preload="metadata" playsinline src="${escaparAtributo(video.href)}"></video></figure>`);
    } else {
      piezas.push(`<a class="ficha-recurso" href="${escaparAtributo(video.href)}" target="_blank" rel="noopener noreferrer">Ver video <span aria-hidden="true">↗</span></a>`);
    }
  }
  if (plano) {
    if (/\.(jpe?g|png|webp|gif|avif)$/i.test(plano.pathname)) {
      piezas.push(`<figure class="ficha-plano"><a href="${escaparAtributo(plano.href)}" target="_blank" rel="noopener noreferrer"><img src="${escaparAtributo(plano.href)}" alt="Plano de ${escaparAtributo(inmueble.titulo || 'la propiedad')}" loading="lazy" decoding="async"></a><figcaption>Ver plano en tamaño completo</figcaption></figure>`);
    } else {
      piezas.push(`<a class="ficha-recurso" href="${escaparAtributo(plano.href)}" target="_blank" rel="noopener noreferrer">Ver plano <span aria-hidden="true">↗</span></a>`);
    }
  }
  return `<section class="ficha-multimedia" aria-label="Video y plano">
          <h2>Video y plano</h2>
          <div class="ficha-multimedia__rejilla">${piezas.join('')}</div>
        </section>`;
}

function jsonLdFicha(inmueble, config, urlPagina, ogImage) {
  const sitio = String(config.sitio || '').replace(/\/+$/, '');
  const proveedor = { '@type': 'RealEstateAgent', name: config.marca?.nombre || 'Inmobiliaria' };
  if (sitio) proveedor.url = `${sitio}/`;
  const telefono = String(inmueble.whatsapp || config.whatsapp || '').replace(/\D/g, '');
  if (telefono) proveedor.telephone = `+${telefono}`;
  const disponibilidad = inmueble.estado === 'vendido'
    ? 'https://schema.org/SoldOut'
    : inmueble.estado === 'reservado'
      ? 'https://schema.org/LimitedAvailability'
      : 'https://schema.org/InStock';
  const objeto = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: inmueble.titulo || '',
    url: urlPagina,
    offers: {
      '@type': 'Offer',
      price: Number(inmueble.precio) || 0,
      priceCurrency: 'USD',
      availability: disponibilidad,
      url: urlPagina
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: inmueble.municipio || 'La Habana',
      addressRegion: 'La Habana',
      addressCountry: 'CU'
    },
    provider: proveedor
  };
  if (inmueble.ref) objeto.identifier = inmueble.ref;
  if (inmueble.descripcion) objeto.description = inmueble.descripcion;
  if (inmueble.alta) objeto.datePosted = inmueble.alta;
  if (ogImage) objeto.image = [ogImage];
  if (Number.isFinite(Number(inmueble.habitaciones))) objeto.numberOfRooms = Number(inmueble.habitaciones);
  if (Number.isFinite(Number(inmueble.banos))) objeto.numberOfBathroomsTotal = Number(inmueble.banos);
  if (Number.isFinite(Number(inmueble.metros)) && Number(inmueble.metros) > 0) {
    objeto.floorSize = { '@type': 'QuantitativeValue', value: Number(inmueble.metros), unitCode: 'MTK' };
  }
  return jsonLd(objeto);
}

function jsonLdOrganizacion(config = {}) {
  const sitio = String(config.sitio || '').replace(/\/+$/, '');
  const objeto = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateAgent',
    name: config.marca?.nombre || 'Inmobiliaria',
    areaServed: { '@type': 'City', name: 'La Habana' },
    address: { '@type': 'PostalAddress', addressLocality: 'La Habana', addressCountry: 'CU' },
    sameAs: [
      'https://www.instagram.com/casa_a_la_vista_inmobiliaria/',
      'https://www.facebook.com/p/Casa-a-Vista-Inmobiliaria-61586571073432/'
    ]
  };
  if (sitio) {
    objeto.url = `${sitio}/`;
    objeto.logo = `${sitio}/assets/img/icono-512.png`;
  }
  const telefono = String(config.whatsapp || '').replace(/\D/g, '');
  if (telefono) objeto.telephone = `+${telefono}`;
  return jsonLd(objeto);
}

export function seleccionarRelacionadas(otros = [], inmueble = {}, maximo = 3, azar = Math.random) {
  const estados = new Set(['disponible', 'reservado']);
  const candidatas = (Array.isArray(otros) ? otros : []).filter((otro) => {
    if (!otro || !otro.ref || otro.ref === inmueble.ref) return false;
    const estado = String(otro.estado || 'disponible').toLowerCase();
    return estados.has(estado);
  });
  for (let i = candidatas.length - 1; i > 0; i -= 1) {
    const j = Math.floor(azar() * (i + 1));
    [candidatas[i], candidatas[j]] = [candidatas[j], candidatas[i]];
  }
  return candidatas.slice(0, maximo);
}

function tarjetaRelacionada(inmueble, opciones = {}) {
  const ref = inmueble.ref || '';
  const url = `../inmueble/${slugDe(inmueble)}.html`;
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
  const fotoPublica = typeof opciones.fotoUrl === 'function' ? opciones.fotoUrl : null;
  const archivoFoto = fotos.length > 0 ? variante640(fotos[0]) : '';
  const rutaEstatica = archivoFoto ? `../fotos/${ref}/${archivoFoto}` : '';
  const srcFoto = (fotoPublica && archivoFoto ? (fotoPublica(archivoFoto, ref) || '') : '') || rutaEstatica;
  const respaldoFoto = fotoPublica && rutaEstatica ? ` data-respaldo="${escaparAtributo(rutaEstatica)}"` : '';
  const foto = archivoFoto
    ? `<img src="${escaparAtributo(srcFoto)}"${respaldoFoto} alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" width="640" height="480">`
    : marcadorFoto(inmueble);
  const periodo = inmueble.operacion === 'alquiler' ? ' <span class="tarjeta__periodo">/mes</span>' : '';
  const datos = [
    inmueble.habitaciones ? plural(inmueble.habitaciones, 'cuarto', 'cuartos') : '',
    inmueble.banos ? plural(inmueble.banos, 'baño', 'baños') : '',
    inmueble.metros ? plural(inmueble.metros, 'm²', 'm²') : ''
  ].filter(Boolean).map((dato) => `<li>${escaparHtml(dato)}</li>`).join('');
  const zona = [...new Set([inmueble.zona, inmueble.municipio].filter(Boolean))].join(', ');
  const precio = Number.isFinite(Number(inmueble.precio)) && inmueble.precio !== null && inmueble.precio !== ''
    ? escaparHtml(formatearPrecio(inmueble.precio)) + periodo
    : 'Precio a consultar';
  const nuevo = esNuevo(inmueble) ? '<span class="etiqueta etiqueta--nuevo">Nuevo</span>' : '';

  return `<article class="tarjeta" data-reveal>
  <a class="tarjeta__enlace" href="${escaparAtributo(url)}">
    <div class="tarjeta__foto">${foto}${nuevo}</div>
    <div class="tarjeta__cuerpo">
      <p class="tarjeta__precio">${precio}</p>
      <p class="tarjeta__ref">ID ${escaparHtml(idPublico(ref))}</p>
      <h3 class="tarjeta__titulo">${escaparHtml(inmueble.titulo)}</h3>
      <p class="tarjeta__zona">${escaparHtml(zona)}</p>
      <ul class="tarjeta__datos">${datos}</ul>
    </div>
  </a>
</article>`;
}

export function fichaHTML(inmueble, config = {}, otros = [], opciones = {}) {
  const sitio = config.sitio || '';
  const slug = slugDe(inmueble);
  const paginaRuta = `/inmueble/${slug}.html`;
  const urlPagina = urlAbsoluta(sitio, paginaRuta);
  const fotosInfo = bloqueFotos(inmueble, config, opciones);
  const precio = formatearPrecio(inmueble.precio);
  const mensaje = `Hola, me interesa la propiedad con ID ${idPublico(inmueble.ref)} (${inmueble.titulo || ''}, ${inmueble.zona || ''}). ¿Sigue disponible?`;
  const whatsappPropiedad = String(inmueble.whatsapp || config.whatsapp || '').replace(/\D/g, '');
  const waUrl = `https://wa.me/${encodeURIComponent(whatsappPropiedad)}?text=${encodeURIComponent(mensaje)}`;
  const domain = extraerDominio(sitio);
  const jsonLdPagina = jsonLdFicha(inmueble, config, urlPagina, fotosInfo.ogImage);

  const filasExtra = [
    Number.isInteger(inmueble.anioConstruccion)
      ? `<tr><th scope="row">Año de construcción</th><td>${escaparHtml(String(inmueble.anioConstruccion))}</td></tr>`
      : '',
    typeof inmueble.documentos === 'string' && inmueble.documentos.trim()
      ? `<tr><th scope="row">Documentos</th><td>${escaparHtml(inmueble.documentos.trim())}</td></tr>`
      : '',
    typeof inmueble.formaPago === 'string' && inmueble.formaPago.trim()
      ? `<tr><th scope="row">Forma de pago</th><td>${escaparHtml(inmueble.formaPago.trim())}</td></tr>`
      : '',
    typeof inmueble.negociable === 'boolean'
      ? `<tr><th scope="row">Negociable</th><td>${inmueble.negociable ? 'Sí' : 'No'}</td></tr>`
      : ''
  ].join('');

  const multimedia = bloqueMultimedia(inmueble);

  const asesorNombre = inmueble.asesor || config.asesor || 'nuestro asesor';
  const usaFotoDeAgencia = !inmueble.asesor || inmueble.asesor === config.asesor;
  const asesorFoto = usaFotoDeAgencia ? urlSegura(config.asesorFoto) : null;
  const inicialesAsesor = String(asesorNombre).trim().split(/\s+/).slice(0, 2)
    .map((parte) => parte[0] || '').join('').toUpperCase() || 'A';
  const avatarAsesor = asesorFoto
    ? `<img class="ficha-asesor__foto" src="${escaparAtributo(asesorFoto.href)}" alt="Foto de ${escaparAtributo(asesorNombre)}" width="44" height="44" loading="lazy" decoding="async">`
    : `<span class="ficha-asesor__iniciales" aria-hidden="true">${escaparHtml(inicialesAsesor)}</span>`;

  const relacionados = seleccionarRelacionadas(
    otros,
    inmueble,
    3,
    typeof opciones.azar === 'function' ? opciones.azar : Math.random
  );

  const bloqueRelacionados = relacionados.length === 0 ? '' : `<section class="banda banda--alterna" aria-labelledby="titulo-relacionados">
    <div class="contenedor">
      <div class="titulo-seccion" data-reveal>
        <div>
          <p class="antetitulo">Otras opciones</p>
          <h2 id="titulo-relacionados">También podría vivir aquí</h2>
        </div>
        <a href="../catalogo.html">Ver todo el catálogo</a>
      </div>
      <div class="rejilla">${relacionados.map((otro) => tarjetaRelacionada(otro, opciones)).join('')}</div>
    </div>
  </section>`;

  const caractList = Array.isArray(inmueble.caracteristicas) && inmueble.caracteristicas.length > 0
    ? `<ul class="caracteristicas-lista">${inmueble.caracteristicas.map((c) => `<li>${icono(iconoCaracteristica(c))}${escaparHtml(c)}</li>`).join('')}</ul>`
    : '<p class="sin-caracteristicas">Sin características adicionales registradas.</p>';

  const servicios = [];
  if (typeof inmueble.gasCalle === 'boolean') {
    servicios.push(servicio('gas', 'Gas de la calle', inmueble.gasCalle ? 'Sí' : 'No', inmueble.gasCalle ? 'si' : 'no'));
  }
  if (typeof inmueble.telefonoFijo === 'boolean') {
    servicios.push(servicio('telefono', 'Teléfono fijo', inmueble.telefonoFijo ? 'Sí' : 'No', inmueble.telefonoFijo ? 'si' : 'no'));
  }
  if (typeof inmueble.cisterna === 'boolean') {
    servicios.push(servicio('cisterna', 'Cisterna propia', inmueble.cisterna ? 'Sí' : 'No', inmueble.cisterna ? 'si' : 'no'));
  }
  let electricidad = '';
  if (ELECTRICIDAD.includes(inmueble.electricidad)) {
    const estado = inmueble.electricidad;
    const tono = estado === 'estable' || estado === 'priorizado' ? 'si' : 'alerta';
    electricidad = `<div class="ficha-electricidad ficha-electricidad--${estado} ficha-electricidad--${tono}">`
      + `<span class="ficha-electricidad__icono">${icono('electricidad')}</span>`
      + '<span class="ficha-electricidad__cuerpo">'
      + '<span class="ficha-electricidad__etiqueta">Electricidad en la zona</span>'
      + `<strong class="ficha-electricidad__valor">${escaparHtml(ETIQUETAS_ELECTRICIDAD[estado])}</strong>`
      + `<span class="ficha-electricidad__nota">${escaparHtml(NOTAS_ELECTRICIDAD[estado] || '')}</span>`
      + '</span></div>';
  }
  const bloqueServicios = servicios.length === 0 && !electricidad ? '' : `<section class="ficha-servicios" aria-label="Servicios de la vivienda">
          <h2>Servicios</h2>
          ${electricidad}
          ${servicios.length > 0 ? `<ul class="servicios-lista">${servicios.join('')}</ul>` : ''}
          <p class="nota-servicios">En La Habana los apagones son parte del día a día: el dato de electricidad dice cómo se comporta la zona, no una garantía.</p>
        </section>`;

  const ogImageTag = fotosInfo.ogImage
    ? `<meta property="og:image" content="${escaparAtributo(fotosInfo.ogImage)}">`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escaparHtml(inmueble.titulo || 'Propiedad')} — ${escaparHtml(inmueble.zona || '')} | ${escaparHtml(config.marca?.nombre || 'Inmobiliaria')}</title>
  <meta name="description" content="${escaparAtributo((inmueble.descripcion || '').slice(0, 160))}">
  <meta name="robots" content="index,follow">
  <link rel="canonical" href="${escaparAtributo(urlPagina)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escaparAtributo(inmueble.titulo || 'Propiedad')}">
  <meta property="og:description" content="${escaparAtributo((inmueble.descripcion || '').slice(0, 200))}">
  <meta property="og:url" content="${escaparAtributo(urlPagina)}">
  ${ogImageTag}
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="../assets/img/favicon.svg">
  <link rel="preload" href="../assets/fuentes/montserrat-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fuentes/montserrat-500.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fuentes/montserrat-600.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fuentes/montserrat-700.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fuentes/montserrat-800.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fuentes/dancing-600.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../assets/css/estilos.css">
  <link rel="stylesheet" href="../assets/css/tema.css">
  <link rel="manifest" href="../manifest.json">
  <meta name="theme-color" content="#106a91">
  ${jsonLdPagina}
</head>
<body>
  ${cintaNuevos(otros, '../')}
  <header class="sitio-cabecera">
    <a class="marca" href="../index.html">
      <picture class="marca__icono">
        <source media="(max-width: 620px)" srcset="../assets/img/logo-movil.svg">
        <img class="marca__logo" src="../assets/img/logo-escritorio.svg" alt="Casa a la Vista — Inmobiliaria" width="640" height="320">
      </picture>
    </a>
    <nav class="cabecera-nav" id="menu-principal" aria-label="Principal">
      <a href="../index.html">Inicio</a>
      <a href="../catalogo.html">Propiedades</a>
      <a href="../quienes-somos.html">Nosotros</a>
      <a href="../contacto.html">Contacto</a>
      <div class="cuenta-nav"><a class="cuenta-nav__entrar" href="../cuenta.html?entrar=1"><span class="cuenta-nav__icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></span><span>Iniciar sesión</span></a></div>
    </nav>
    <button type="button" class="menu-boton" aria-expanded="false" aria-controls="menu-principal" aria-label="Abrir menú">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    </button>
  </header>
  <main class="contenedor ficha" data-ficha data-ref="${escaparAtributo(String(inmueble.ref || ''))}" data-id="${escaparAtributo(idPublico(inmueble.ref))}" data-titulo="${escaparAtributo(String(inmueble.titulo || ''))}">
    <nav class="migas" aria-label="Migas de pan"><a href="../index.html">Inicio</a> &rsaquo; <a href="../catalogo.html">Catálogo</a> &rsaquo; <span>${escaparHtml(inmueble.titulo || '')}</span></nav>
    <div class="ficha-cabeza" data-reveal>
      <p class="ficha-zona">${icono('pin')}<span>${escaparHtml([...new Set([inmueble.zona, inmueble.municipio].filter(Boolean))].join(', '))}</span></p>
      <h1 class="ficha-titulo">${escaparHtml(inmueble.titulo || '')}</h1>
      <p class="ficha-precio">${escaparHtml(precio)}</p>
      <p class="ficha-ref">ID <strong>${escaparHtml(idPublico(inmueble.ref))}</strong></p>
      <ul class="ficha-resumen">
        ${inmueble.metros ? `<li>${icono('metros')}<span>${escaparHtml(String(inmueble.metros))} m²</span></li>` : ''}
        ${inmueble.habitaciones ? `<li>${icono('cama')}<span>${escaparHtml(plural(inmueble.habitaciones, 'cuarto', 'cuartos'))}</span></li>` : ''}
        ${inmueble.banos ? `<li>${icono('bano')}<span>${escaparHtml(plural(inmueble.banos, 'baño', 'baños'))}</span></li>` : ''}
        ${inmueble.plantas ? `<li>${icono('plantas')}<span>${escaparHtml(plural(inmueble.plantas, 'planta', 'plantas'))}</span></li>` : ''}
      </ul>
      <div class="ficha-acciones">
        <button class="btn btn-secundario" type="button" data-accion="favorito" aria-pressed="false">${icono('corazon')}<span class="btn__texto">Guardar en favoritos</span></button>
        <button class="btn btn-secundario" type="button" data-accion="comparar" aria-pressed="false">${icono('comparar')}<span class="btn__texto">Comparar</span></button>
        <button class="btn btn-secundario" type="button" data-accion="compartir">${icono('compartir')}<span class="btn__texto">Compartir</span></button>
      </div>
      <p class="ficha-visitas" id="ficha-visitas"></p>
      <p class="ficha-aviso" id="comparar-aviso" hidden></p>
      <p class="ficha-aviso" id="compartir-aviso" hidden></p>
    </div>
    <div class="ficha-rejilla">
      <div>
        <section class="ficha-galeria" data-reveal aria-label="Fotos de la propiedad">
          ${fotosInfo.galeria}
        </section>
        <section class="ficha-descripcion" data-reveal aria-label="Descripción">
          <h2>Descripción</h2>
          <p>${escaparHtml(inmueble.descripcion || '')}</p>
        </section>
        ${multimedia}
      </div>
      <aside class="ficha-lateral">
        <section class="ficha-datos" data-reveal aria-label="Datos de la propiedad">
          <h2>Datos</h2>
          <table class="tabla-datos">
            <tbody>
              <tr><th scope="row">Tipo</th><td>${escaparHtml(textoTipo(inmueble.tipo))}</td></tr>
              <tr><th scope="row">Operación</th><td>${escaparHtml(inmueble.operacion || '')}</td></tr>
              <tr><th scope="row">Municipio</th><td>${escaparHtml(inmueble.municipio || '')}</td></tr>
              <tr><th scope="row">Barrio</th><td>${escaparHtml(inmueble.zona || '')}</td></tr>
              <tr><th scope="row">Habitaciones</th><td>${String(inmueble.habitaciones ?? '')}</td></tr>
              <tr><th scope="row">Baños</th><td>${String(inmueble.banos ?? '')}</td></tr>
              <tr><th scope="row">Metros cuadrados</th><td>${String(inmueble.metros ?? '')}</td></tr>
              <tr><th scope="row">Plantas</th><td>${String(inmueble.plantas ?? '')}</td></tr>
              ${filasExtra}
              <tr><th scope="row">Publicado</th><td>${inmueble.alta ? `<time datetime="${escaparAtributo(String(inmueble.alta))}" data-publicado>${escaparHtml(haceCuanto(inmueble.alta) || '—')}</time>` : '—'}</td></tr>
            </tbody>
          </table>
        </section>
        <section class="ficha-caracteristicas" data-reveal aria-label="Características">
          <h2>Características</h2>
          ${caractList}
        </section>
        ${bloqueServicios}
        <section class="ficha-contacto" data-reveal aria-label="Contacto">
          <h2>Contacto</h2>
          <div class="ficha-asesor">
            ${avatarAsesor}
            <div>
              <span class="ficha-asesor__etiqueta">Le atiende</span>
              <strong class="ficha-asesor__nombre">${escaparHtml(asesorNombre)}</strong>
            </div>
          </div>
          <p class="nota-privacidad">Zona: ${escaparHtml(inmueble.zona || '')}. No se publica la dirección exacta.</p>
          <a class="btn btn-whatsapp" href="${escaparAtributo(waUrl)}" rel="noopener noreferrer" target="_blank">Consultar por WhatsApp</a>
          <form class="ficha-pedir" id="ficha-pedir" data-whatsapp="${escaparAtributo(whatsappPropiedad)}">
            <h3>Pedir una visita</h3>
            <label>Su nombre<input type="text" name="nombre" autocomplete="name" required></label>
            <div class="fila">
              <label>Día preferido<input type="date" name="dia"></label>
              <label>Hora<input type="time" name="hora"></label>
            </div>
            <button class="btn" type="submit">Pedir visita por WhatsApp</button>
            <p class="nota-privacidad">La visita se acuerda con el propietario en el día y la hora que convengan.</p>
          </form>
        </section>
      </aside>
    </div>
    ${bloqueRelacionados}
  </main>
  <footer class="sitio-pie" id="contacto">
  <div class="pie-cta">
    <div class="contenedor pie-cta__caja" data-reveal>
      <div>
        <h2>¿Busca casa o quiere vender la suya?</h2>
        <p>Cuéntenos qué necesita y le enviamos opciones que encajen. Sin compromiso y sin publicar su dirección.</p>
      </div>
      <div class="pie-cta__botones">
        <a class="btn btn-claro" href="https://wa.me/${escaparAtributo(String(config.whatsapp || ''))}">Escribir por WhatsApp</a>
        <a class="btn btn-linea" href="../catalogo.html">Ver propiedades</a>
      </div>
    </div>
  </div>
  <div class="contenedor pie-cuerpo" data-reveal>
    <div class="pie-columnas">
      <div class="pie-marca-bloque">
        <picture class="pie-logo-marco">
          <source media="(max-width: 620px)" srcset="../assets/img/logo-movil.svg">
          <img class="pie-logo" src="../assets/img/logo-escritorio.svg" alt="Casa a la Vista — Inmobiliaria" width="640" height="320">
        </picture>
        <p>${escaparHtml(String(config.eslogan || 'Tu hogar en manos seguras. Confianza que abre puertas'))}</p>
        <p>Casas y apartamentos en La Habana. Le acompañamos desde la primera visita hasta las llaves.</p>
      </div>
      <div>
        <h2><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z"/></svg>Explorar</h2>
        <ul>
          <li><a href="../index.html">Inicio</a></li>
          <li><a href="../catalogo.html">Propiedades</a></li>
          <li><a href="../quienes-somos.html">Nosotros</a></li>
          <li><a href="../contacto.html">Contacto</a></li>
          <li><a href="../cuenta.html">Iniciar sesión</a></li>
        </ul>
      </div>
      <div>
        <h2><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z"/><path d="M8 2v16"/><path d="M16 6v16"/></svg>Guía de La Habana</h2>
        <ul class="pie-municipios">
            <li><a href="../catalogo.html?municipio=Boyeros">Boyeros</a></li>
            <li><a href="../catalogo.html?municipio=Centro%20Habana">Centro Habana</a></li>
            <li><a href="../catalogo.html?municipio=Cerro">Cerro</a></li>
            <li><a href="../catalogo.html?municipio=Diez%20de%20Octubre">Diez de Octubre</a></li>
            <li><a href="../catalogo.html?municipio=Habana%20del%20Este">Habana del Este</a></li>
            <li><a href="../catalogo.html?municipio=La%20Habana%20Vieja">La Habana Vieja</a></li>
            <li><a href="../catalogo.html?municipio=La%20Lisa">La Lisa</a></li>
            <li><a href="../catalogo.html?municipio=Marianao">Marianao</a></li>
            <li><a href="../catalogo.html?municipio=Playa">Playa</a></li>
            <li><a href="../catalogo.html?municipio=Plaza%20de%20la%20Revoluci%C3%B3n">Plaza de la Revolución</a></li>
        </ul>
      </div>
      <div>
        <h2><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></svg>Propiedades</h2>
        <ul>
          <li><a href="../catalogo.html">Catálogo completo</a></li>
          <li><a href="../catalogo.html?operacion=venta">En venta</a></li>
          <li><a href="../catalogo.html?operacion=alquiler">En alquiler</a></li>
          <li><a href="../catalogo.html?tipo=local">Locales y oficinas</a></li>
          <li><a href="../comparar.html">Comparar propiedades</a></li>
        </ul>
      </div>
      <div>
        <h2><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>Contacto</h2>
        <ul class="pie-lista">
          <li><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/></svg><a href="https://wa.me/${escaparAtributo(String(config.whatsapp || ''))}">WhatsApp ${escaparHtml(formatearTelefono(config.whatsapp))}</a></li>${filaTelefono2(config)}
          <li><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg><span>${escaparHtml(String(config.direccion || 'Calle 3ra entre C y D, La Habana, Cuba'))}</span></li>
          <li><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg><span>${escaparHtml(String(config.horario || 'Lun a sáb · 9:00 a 18:00'))}</span></li>
        </ul>
      </div>
    </div>
    <div class="pie-siguenos">
      <h2 class="pie-siguenos__titulo">Síguenos</h2>
      <ul class="pie-siguenos__lista">
        <li><a class="pie-social" href="../index.html" aria-label="Inicio" title="Inicio"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg></a></li>
        <li><a class="pie-social" href="../catalogo.html" aria-label="Buscar propiedades" title="Buscar propiedades"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.3 4.3"/></svg></a></li>
        <li><a class="pie-social" href="mailto:${escaparAtributo(String(config.correo || 'casaalavistainmobiliaria@gmail.com'))}" aria-label="Correo" title="Correo"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg></a></li>
        <li><a class="pie-social" href="https://www.instagram.com/casa_a_la_vista_inmobiliaria/" rel="noopener noreferrer" target="_blank" aria-label="Instagram de Casa a la Vista" title="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.4 6.6h.01"/></svg></a></li>
        <li><a class="pie-social" href="https://www.facebook.com/p/Casa-a-Vista-Inmobiliaria-61586571073432/" rel="noopener noreferrer" target="_blank" aria-label="Facebook de Casa a la Vista" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg></a></li>
      </ul>
    </div>
    <div class="pie-legal">
      <p class="pie-legal__credito"><img class="pie-legal__logo" src="../assets/img/favicon.svg" alt="" width="22" height="22">&copy; ${new Date().getFullYear()} ${escaparHtml(config.marca?.nombre || 'Inmobiliaria')}</p>
      <p><a href="../legal.html#aviso-legal">Aviso legal</a> · <a href="../legal.html#privacidad">Privacidad</a> · <a href="../legal.html#creditos-fotos">Créditos de fotos</a> · <a href="../panel/">Acceso clientes</a></p>
    </div>
  </div>
</footer>
  <script type="module" src="../assets/js/ficha.mjs"></script>
  <script type="module" src="../assets/js/nav.mjs"></script>
</body>
</html>`;
}

export function sitemapXML(inmuebles = [], config = {}, barrios = []) {
  const base = String(config.sitio || '').replace(/\/+$/, '');
  const urls = [
    `${base}/index.html`,
    `${base}/catalogo.html`,
    `${base}/legal.html`,
    `${base}/comparar.html`,
    `${base}/quienes-somos.html`,
    `${base}/contacto.html`
  ];
  for (const barrio of barrios || []) {
    urls.push(`${base}/barrio/${barrio.slug}.html`);
  }
  for (const inm of inmuebles || []) {
    const estado = String(inm.estado || '').toLowerCase();
    if (estado === 'vendido') continue;
    const slug = slugDe(inm);
    urls.push(`${base}/inmueble/${slug}.html`);
  }
  const entries = urls.map((u) => `  <url><loc>${escaparHtml(u)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>`;
}

export function robotsTXT(config = {}) {
  const base = String(config.sitio || '').replace(/\/+$/, '');
  const sitemap = base ? `\nSitemap: ${base}/sitemap.xml\n` : '';
  return `User-agent: *
Allow: /
Disallow: /panel/
${sitemap}`;
}

/**
 * Cinta de novedades: anuncia los municipios de los inmuebles más recientes.
 * Se calcula al generar el sitio, así que nunca queda desfasada ni inventa datos.
 * `prefijo` es '' en las páginas de la raíz y '../' en fichas y barrios.
 */
export function cintaNuevos(inmuebles = [], prefijo = '') {
  const lista = [...(inmuebles || [])]
    .filter((inmueble) => inmueble && inmueble.municipio && inmueble.estado !== 'archivado')
    .sort((a, b) => String(b.alta || '').localeCompare(String(a.alta || '')));

  const municipios = [];
  for (const inmueble of lista) {
    if (!municipios.includes(inmueble.municipio)) municipios.push(inmueble.municipio);
    if (municipios.length === 2) break;
  }

  const enlaceMunicipio = (nombre) => escaparAtributo(`${prefijo}catalogo.html?municipio=${encodeURIComponent(nombre)}`);
  const nombreMunicipio = (nombre) => `<a href="${enlaceMunicipio(nombre)}">${escaparHtml(nombre)}</a>`;

  let texto;
  if (municipios.length === 2) {
    texto = `Nuevas propiedades en ${nombreMunicipio(municipios[0])} y ${nombreMunicipio(municipios[1])}`;
  } else if (municipios.length === 1) {
    texto = `Nueva propiedad en ${nombreMunicipio(municipios[0])}`;
  } else {
    texto = 'Venta y alquiler en La Habana · Precios en USD';
  }

  const catalogo = escaparAtributo(`${prefijo}catalogo.html`);
  const lema = 'Con Casa a la Vista, su felicidad a la vista';
  const contenido = `${texto}<span class="cinta__punto" aria-hidden="true">✦</span><span class="cinta__lema">${escaparHtml(lema)}</span><span class="cinta__punto" aria-hidden="true">✦</span><a class="barra-superior__enlace" href="${catalogo}">Ver el catálogo <span aria-hidden="true">→</span></a>`;
  // La segunda copia es solo visual: sus enlaces no entran en el tabulador.
  const copia = contenido.replace(/<a /g, '<a tabindex="-1" ');
  // Seis grupos idénticos: la pista avanza un grupo por vuelta (1/6) y siempre
  // quedan cinco grupos cubriendo la pantalla, así que no se corta ni da saltos.
  const GRUPOS = 6;
  const grupos = Array.from({ length: GRUPOS }, (_, i) => (i === 0
    ? `<p class="cinta__grupo"><span class="barra-superior__texto">${contenido}</span></p>`
    : `<p class="cinta__grupo" aria-hidden="true"><span class="barra-superior__texto">${copia}</span></p>`)).join('\n        ');

  return `<div class="barra-superior">
    <div class="cinta">
      <div class="cinta__pista" style="--cinta-grupos: ${GRUPOS}">
        ${grupos}
      </div>
    </div>
  </div>`;
}

export function aplicarPlantilla(html, { config = {}, datos = [], prefijo = '' } = {}) {
  let salida = String(html || '');
  const anio = config.anio || new Date().getFullYear();
  salida = salida.replace(/\{\{marca\.nombre\}\}/g, String(config.marca?.nombre || ''));
  salida = salida.replace(/\{\{marca\.color\}\}/g, String(config.marca?.color || ''));
  salida = salida.replace(/\{\{whatsapp\}\}/g, String(config.whatsapp || ''));
  salida = salida.replace(/\{\{telefono\}\}/g, formatearTelefono(config.whatsapp || '5350524448') || '+53 5052 4448');
  salida = salida.replace(/\{\{telefono2\}\}/g, formatearTelefono(config.telefono2 || '5353396474') || '+53 5339 6474');
  salida = salida.replace(/\{\{telefono2Digitos\}\}/g, String(config.telefono2 || '5353396474'));
  salida = salida.replace(/\{\{correo\}\}/g, escaparHtml(String(config.correo || 'casaalavistainmobiliaria@gmail.com')));
  salida = salida.replace(/\{\{direccion\}\}/g, escaparHtml(String(config.direccion || 'Calle 3ra entre C y D, La Habana, Cuba')));
  salida = salida.replace(/\{\{horario\}\}/g, escaparHtml(String(config.horario || 'Lun a sáb · 9:00 a 18:00')));
  salida = salida.replace(/\{\{gestora\}\}/g, escaparHtml(String(config.gestora || config.asesor || 'Laura Patiño')));
  salida = salida.replace(/\{\{eslogan\}\}/g, escaparHtml(String(config.eslogan || 'Tu hogar en manos seguras. Confianza que abre puertas')));
  salida = salida.replace(/\{\{bio\}\}/g, escaparHtml(String(config.bio || 'Gestión y asesoría inmobiliarias. Compra y venta de casas, apartamentos y penthouses.')));
  salida = salida.replace(/\{\{anio\}\}/g, String(anio));
  salida = salida.replace(/\{\{cinta\}\}/g, cintaNuevos(datos, prefijo));
  if (salida.includes('<!--JSONLD-->')) {
    salida = salida.replace('<!--JSONLD-->', jsonLdOrganizacion(config));
  }
  const datosJson = escapeJS(JSON.stringify(datos));
  salida = salida.replace('<!--DATOS-->', `<script>window.INMUEBLES = ${datosJson};</script>`);
  return salida;
}