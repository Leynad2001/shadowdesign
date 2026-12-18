// Páginas por barrio: una página estática por zona con inmuebles publicados.
import { MUNICIPIOS } from '../../web/js/mapa-datos.mjs';
import { escaparAtributo, escaparHtml } from '../../web/js/html.mjs';
import { normalizar, slugBarrio } from '../../web/js/formato.mjs';
import { tarjetaHTML } from '../../web/js/tarjeta.mjs';
import { cintaNuevos, filaTelefono2, formatearTelefono } from './render.mjs';
import { lemaDe } from '../../web/js/barrios-lemas.mjs';
import { BARRIOS } from '../../web/js/lugares.mjs';
import { descripcionDe } from '../../web/js/barrios-representativos.mjs';

export { slugBarrio };

export function introDe(nombre) {
  return descripcionDe(nombre);
}

export function barriosDe(inmuebles = []) {
  const mapa = new Map();
  for (const inmueble of inmuebles || []) {
    if (String(inmueble.estado || '').toLowerCase() === 'vendido') continue;
    const nombre = String(inmueble.zona || inmueble.municipio || '').trim();
    if (!nombre) continue;
    const clave = slugBarrio(nombre);
    const actual = mapa.get(clave) || { nombre, slug: clave, total: 0, inmuebles: [] };
    actual.total += 1;
    actual.inmuebles.push(inmueble);
    mapa.set(clave, actual);
  }
  return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

function tarjetasDe(inmuebles = [], whatsapp = '') {
  return inmuebles
    .map((inmueble) => tarjetaHTML(inmueble, { base: '../', whatsapp }))
    .join('\n');
}

function municipioDeBarrio(barrio) {
  const municipio = String(barrio?.inmuebles?.[0]?.municipio || '').trim();
  if (municipio) return municipio;
  return BARRIOS.find((b) => b.nombre === barrio?.nombre)?.municipio || '';
}

function barriosDelMunicipio(municipio, barrios = []) {
  const conPagina = new Map((barrios || []).map((b) => [b.nombre, b]));
  return BARRIOS
    .filter((b) => b.municipio === municipio)
    .map((b) => {
      const pagina = conPagina.get(b.nombre);
      return {
        nombre: b.nombre,
        municipio: b.municipio,
        slug: slugBarrio(b.nombre),
        total: pagina?.total || 0,
        tienePagina: Boolean(pagina)
      };
    })
    .sort((a, b) => {
      if (a.tienePagina !== b.tienePagina) return a.tienePagina ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, 'es');
    });
}

function otrosBarrios(barrios, actual) {
  return barrios
    .filter((b) => b.nombre !== actual.nombre)
    .map((b) => {
      const href = b.tienePagina
        ? `./${escaparAtributo(b.slug)}.html`
        : `../catalogo.html?municipio=${escaparAtributo(encodeURIComponent(b.municipio))}&zona=${escaparAtributo(encodeURIComponent(b.nombre))}`;
      return `<a class="barrio-chip${b.tienePagina ? ' barrio-chip--con' : ''}" href="${href}"><span>${escaparHtml(b.nombre)}</span></a>`;
    })
    .join('');
}

function enlacesMunicipios(inmuebles = []) {
  const conStock = new Set((inmuebles || [])
    .map((inmueble) => String(inmueble.municipio || '').trim())
    .filter(Boolean));
  return MUNICIPIOS
    .filter((m) => conStock.has(m.nombre))
    .map((m) => `<li><a href="../catalogo.html?municipio=${encodeURIComponent(m.nombre)}">${escaparHtml(m.nombre)}</a></li>`)
    .join('');
}

export function paginaBarrio({ barrio, barrios = [], config = {}, inmuebles = [] }) {
  const base = String(config.sitio || '').replace(/\/+$/, '');
  const url = `${base}/barrio/${barrio.slug}.html`;
  const descripcion = `${barrio.total} ${barrio.total === 1 ? 'propiedad' : 'propiedades'} en ${barrio.nombre}, La Habana. Casas y apartamentos en venta y alquiler, precios en USD.`;
  const intro = introDe(barrio.nombre);
  const whatsapp = String(config.whatsapp || '');
  const anio = new Date().getFullYear();
  const marca = String(config.marca?.nombre || 'Casa a la Vista');
  const tarjetas = tarjetasDe(barrio.inmuebles, whatsapp);
  const municipio = municipioDeBarrio(barrio);
  const mismos = municipio ? barriosDelMunicipio(municipio, barrios) : [];
  const candidatos = mismos.filter((b) => b.nombre !== barrio.nombre);
  const listaOtros = candidatos.length > 0
    ? mismos
    : barrios.map((b) => ({ ...b, municipio: municipioDeBarrio(b), tienePagina: true }));
  const bloqueOtros = otrosBarrios(listaOtros, barrio);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Propiedades en ${escaparHtml(barrio.nombre)} — venta y alquiler | ${escaparHtml(marca)}</title>
  <meta name="description" content="${escaparAtributo(descripcion)}">
  <meta name="robots" content="index,follow">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Propiedades en ${escaparAtributo(barrio.nombre)} | ${escaparAtributo(marca)}">
  <meta property="og:description" content="${escaparAtributo(descripcion)}">
  <meta property="og:url" content="${escaparAtributo(url)}">
  <link rel="canonical" href="${escaparAtributo(url)}">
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
</head>
<body>

  ${cintaNuevos(inmuebles, '../')}

  <header class="sitio-cabecera">
    <a class="marca" href="../index.html">
      <picture class="marca__icono">
        <source media="(max-width: 620px)" srcset="../assets/img/logo-movil.svg">
        <img class="marca__logo" src="../assets/img/logo-escritorio.svg" alt="${escaparAtributo(marca)} — Inmobiliaria" width="640" height="320">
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

  <main>
    <nav class="migas contenedor" aria-label="Ruta">
      <a href="../index.html">Inicio</a> <span aria-hidden="true">/</span>
      <a href="../index.html#barrios">Barrios</a> <span aria-hidden="true">/</span>
      <span aria-current="page">${escaparHtml(barrio.nombre)}</span>
    </nav>

    <section class="barrio-hero">
      <div class="contenedor">
        <p class="antetitulo">Propiedades por barrio</p>
        <h1>${escaparHtml(barrio.nombre)}</h1>
        ${lemaDe(barrio.nombre) ? `<p class="barrio-hero__lema">${escaparHtml(lemaDe(barrio.nombre))}</p>` : ''}
        ${intro ? `<p class="barrio-hero__intro">${escaparHtml(intro)}</p>` : ''}
        <p class="barrio-hero__cuenta">${barrio.total} ${barrio.total === 1 ? 'propiedad publicada' : 'propiedades publicadas'}${municipio ? ` · Municipio ${escaparHtml(municipio)}` : ''} · <a href="../catalogo.html?zona=${encodeURIComponent(barrio.nombre)}">ver en el catálogo</a></p>
      </div>
    </section>

    <section class="banda contenedor" aria-labelledby="titulo-barrio">
      <div class="titulo-seccion" data-reveal>
        <div>
          <p class="antetitulo">Disponibles ahora</p>
          <h2 id="titulo-barrio">Casas y apartamentos en ${escaparHtml(barrio.nombre)}</h2>
        </div>
        <a href="../catalogo.html?zona=${encodeURIComponent(barrio.nombre)}">Filtrar en el catálogo</a>
      </div>
      <div class="rejilla">
${tarjetas}
      </div>
    </section>

    <section class="banda banda--alterna" id="barrios" aria-labelledby="titulo-otros">
      <div class="contenedor">
        <div class="titulo-seccion" data-reveal>
          <div>
            <p class="antetitulo">Seguir mirando</p>
            <h2 id="titulo-otros">Otros barrios${municipio ? ` de ${escaparHtml(municipio)}` : ''}</h2>
          </div>
        </div>
        <div class="barrios-chips barrios-chips--chips">${bloqueOtros}</div>
      </div>
    </section>
  </main>

  <footer class="sitio-pie" id="contacto">
    <div class="pie-cta">
      <div class="contenedor pie-cta__caja" data-reveal>
        <div>
          <h2>¿Busca casa en ${escaparHtml(barrio.nombre)}?</h2>
          <p>Cuéntenos qué necesita y le enviamos opciones que encajen. Sin compromiso y sin publicar su dirección.</p>
        </div>
        <div class="pie-cta__botones">
          <a class="btn btn-claro" href="https://wa.me/${escaparAtributo(whatsapp)}">Escribir por WhatsApp</a>
          <a class="btn btn-linea" href="../catalogo.html">Ver propiedades</a>
        </div>
      </div>
    </div>
    <div class="contenedor pie-cuerpo" data-reveal>
      <div class="pie-columnas">
        <div class="pie-marca-bloque">
          <picture class="pie-logo-marco">
            <source media="(max-width: 620px)" srcset="../assets/img/logo-movil.svg">
            <img class="pie-logo" src="../assets/img/logo-escritorio.svg" alt="${escaparAtributo(marca)} — Inmobiliaria" width="640" height="320">
          </picture>
          <p>${escaparHtml(String(config.eslogan || 'Tu hogar en manos seguras. Confianza que abre puertas'))}</p>
          <p>Casas y apartamentos en La Habana. Le acompañamos desde la primera visita hasta las llaves.</p>
          <p>Precios en USD. No publicamos la dirección exacta de las propiedades.</p>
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
          <ul class="pie-municipios">${enlacesMunicipios(inmuebles)}</ul>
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
            <li><svg class="pie-icono" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/></svg><a href="https://wa.me/${escaparAtributo(whatsapp)}">WhatsApp ${escaparHtml(formatearTelefono(whatsapp))}</a></li>${filaTelefono2(config)}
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
        <p class="pie-legal__credito"><img class="pie-legal__logo" src="../assets/img/favicon.svg" alt="" width="22" height="22">&copy; ${anio} ${escaparHtml(marca)}</p>
        <p><a href="../legal.html#aviso-legal">Aviso legal</a> · <a href="../legal.html#privacidad">Privacidad</a> · <a href="../legal.html#creditos-fotos">Créditos de fotos</a> · <a href="../panel/">Acceso clientes</a></p>
      </div>
    </div>
  </footer>

  <script type="module" src="../assets/js/nav.mjs"></script>
</body>
</html>`;
}
