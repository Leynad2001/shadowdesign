// Render HTML (sitemap, robots, ficha, plantilla)
import { formatearPrecio, idPublico, plural, slugDe } from '../../web/js/formato.mjs';
import { icono, iconoCaracteristica } from '../../web/js/iconos.mjs';
import {
  escaparAtributo,
  escaparHtml,
  marcadorFoto,
  textoTipo,
  variante640
} from '../../web/js/html.mjs';

export { escaparHtml, textoTipo, variante640 };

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

function bloqueFotos(inmueble, config) {
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
  if (fotos.length === 0) {
    return { galeria: marcadorFoto(inmueble), ogImage: null };
  }
  const principal = fotos[0];
  const base = urlAbsoluta(config.sitio, `/fotos/${encodeURIComponent(inmueble.ref)}/`);
  const principal640 = variante640(principal);
  const ogImage = `${base}${encodeURIComponent(principal640)}`;
  const thumbs = fotos.map((f, idx) => {
    const t640 = variante640(f);
    return `<img src="${escaparAtributo(base + encodeURIComponent(t640))}" alt="${escaparAtributo(inmueble.titulo)} - foto ${idx + 1}" class="thumb">`;
  }).join('');
  const mainImg = `${base}${encodeURIComponent(principal)}`;
  const galeria = `
    <div class="galeria-principal">
      <img src="${escaparAtributo(mainImg)}" alt="${escaparAtributo(inmueble.titulo)}">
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

function tarjetaRelacionada(inmueble) {
  const ref = inmueble.ref || '';
  const url = `../inmueble/${slugDe(inmueble)}.html`;
  const fotos = Array.isArray(inmueble.fotos) ? inmueble.fotos.filter(Boolean) : [];
  const foto = fotos.length > 0
    ? `<img src="../fotos/${escaparAtributo(ref)}/${escaparAtributo(variante640(fotos[0]))}" alt="${escaparAtributo(inmueble.titulo)}" loading="lazy" width="640" height="480">`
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

  return `<article class="tarjeta">
  <a class="tarjeta__enlace" href="${escaparAtributo(url)}">
    <div class="tarjeta__foto">${foto}</div>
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

export function fichaHTML(inmueble, config = {}, otros = []) {
  const sitio = config.sitio || '';
  const slug = slugDe(inmueble);
  const paginaRuta = `/inmueble/${slug}.html`;
  const urlPagina = urlAbsoluta(sitio, paginaRuta);
  const fotosInfo = bloqueFotos(inmueble, config);
  const precio = formatearPrecio(inmueble.precio);
  const mensaje = `Hola, me interesa el inmueble con ID ${idPublico(inmueble.ref)} (${inmueble.titulo || ''}, ${inmueble.zona || ''}). ¿Sigue disponible?`;
  const waUrl = `https://wa.me/${encodeURIComponent(String(config.whatsapp || ''))}?text=${encodeURIComponent(mensaje)}`;
  const domain = extraerDominio(sitio);

  const relacionados = (Array.isArray(otros) ? otros : [])
    .filter((otro) => otro && otro.ref !== inmueble.ref)
    .sort((a, b) => (a.zona === inmueble.zona ? 0 : 1) - (b.zona === inmueble.zona ? 0 : 1))
    .slice(0, 3);

  const bloqueRelacionados = relacionados.length === 0 ? '' : `<section class="banda banda--alterna" aria-labelledby="titulo-relacionados">
    <div class="contenedor">
      <div class="titulo-seccion">
        <div>
          <p class="antetitulo">Otras opciones</p>
          <h2 id="titulo-relacionados">También podría vivir aquí</h2>
        </div>
        <a href="../catalogo.html">Ver todo el catálogo</a>
      </div>
      <div class="rejilla">${relacionados.map(tarjetaRelacionada).join('')}</div>
    </div>
  </section>`;

  const caractList = Array.isArray(inmueble.caracteristicas) && inmueble.caracteristicas.length > 0
    ? `<ul class="caracteristicas-lista">${inmueble.caracteristicas.map((c) => `<li>${icono(iconoCaracteristica(c))}${escaparHtml(c)}</li>`).join('')}</ul>`
    : '<p class="sin-caracteristicas">Sin características adicionales registradas.</p>';

  const demoBanner = inmueble.demo === true
    ? `<div class="aviso-demo" role="note">Contenido de demostración. Este inmueble es ficticio.</div>`
    : '';

  const ogImageTag = fotosInfo.ogImage
    ? `<meta property="og:image" content="${escaparAtributo(fotosInfo.ogImage)}">`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escaparHtml(inmueble.titulo || 'Inmueble')} — ${escaparHtml(inmueble.zona || '')} | ${escaparHtml(config.marca?.nombre || 'Inmobiliaria')}</title>
  <meta name="description" content="${escaparAtributo((inmueble.descripcion || '').slice(0, 160))}">
  <meta name="robots" content="index,follow">
  <link rel="canonical" href="${escaparAtributo(urlPagina)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escaparAtributo(inmueble.titulo || 'Inmueble')}">
  <meta property="og:description" content="${escaparAtributo((inmueble.descripcion || '').slice(0, 200))}">
  <meta property="og:url" content="${escaparAtributo(urlPagina)}">
  ${ogImageTag}
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/jpeg" href="../assets/img/logo.jpg">
  <link rel="stylesheet" href="../assets/css/estilos.css">
  <link rel="stylesheet" href="../assets/css/tema.css">
  <link rel="manifest" href="../manifest.json">
  <meta name="theme-color" content="#106a91">
</head>
<body>
  ${demoBanner}
  <div class="barra-superior">
    <div class="contenedor">
      <span>Venta y alquiler en La Habana · Precios en USD</span>
      <nav aria-label="Accesos rápidos"><a href="../catalogo.html">Ver inmuebles</a></nav>
    </div>
  </div>
  <header class="sitio-cabecera">
    <a class="marca" href="../index.html">
      <img class="marca__logo" src="../assets/img/logo.jpg" alt="Casa a la Vista — Inmobiliaria" width="150" height="150">
    </a>
    <nav class="cabecera-nav" aria-label="Principal">
      <a href="../index.html">Inicio</a>
      <div class="nav-rama" data-nav-rama>
        <button type="button" class="nav-rama__boton" aria-expanded="false" aria-controls="menu-inmuebles">Inmuebles <span aria-hidden="true">▾</span></button>
        <div class="nav-arbol" id="menu-inmuebles" hidden>
          <ul>
            <li><a href="../catalogo.html">Todos los inmuebles</a></li>
            <li><a href="../catalogo.html?operacion=venta">En venta</a></li>
            <li><a href="../catalogo.html?operacion=alquiler">En alquiler</a></li>
            <li><details class="nav-grupo"><summary><span>Por municipio</span><span class="nav-grupo__flecha" aria-hidden="true">▾</span></summary><ul>
              <li><a href="../catalogo.html?municipio=Arroyo%20Naranjo">Arroyo Naranjo</a></li>
              <li><a href="../catalogo.html?municipio=Boyeros">Boyeros</a></li>
              <li><a href="../catalogo.html?municipio=Centro%20Habana">Centro Habana</a></li>
              <li><a href="../catalogo.html?municipio=Cerro">Cerro</a></li>
              <li><a href="../catalogo.html?municipio=Cotorro">Cotorro</a></li>
              <li><a href="../catalogo.html?municipio=Diez%20de%20Octubre">Diez de Octubre</a></li>
              <li><a href="../catalogo.html?municipio=Guanabacoa">Guanabacoa</a></li>
              <li><a href="../catalogo.html?municipio=Habana%20del%20Este">Habana del Este</a></li>
              <li><a href="../catalogo.html?municipio=Habana%20Vieja">Habana Vieja</a></li>
              <li><a href="../catalogo.html?municipio=La%20Lisa">La Lisa</a></li>
              <li><a href="../catalogo.html?municipio=Marianao">Marianao</a></li>
              <li><a href="../catalogo.html?municipio=Playa">Playa</a></li>
              <li><a href="../catalogo.html?municipio=Plaza%20de%20la%20Revoluci%C3%B3n">Plaza de la Revolución</a></li>
              <li><a href="../catalogo.html?municipio=Regla">Regla</a></li>
              <li><a href="../catalogo.html?municipio=San%20Miguel%20del%20Padr%C3%B3n">San Miguel del Padrón</a></li>
              </ul></details></li>
            <li><details class="nav-grupo"><summary><span>Por tipo</span><span class="nav-grupo__flecha" aria-hidden="true">▾</span></summary><ul>
              <li><a href="../catalogo.html?tipo=casa">Casa</a></li>
              <li><a href="../catalogo.html?tipo=apartamento">Apartamento</a></li>
              <li><a href="../catalogo.html?tipo=solar">Solar</a></li>
              <li><a href="../catalogo.html?tipo=local">Local</a></li>
              <li><a href="../catalogo.html?tipo=oficina">Oficina</a></li>
              </ul></details></li>
            <li><details class="nav-grupo"><summary><span>Más</span><span class="nav-grupo__flecha" aria-hidden="true">▾</span></summary><ul>
                <li><a href="../index.html#municipios">Mapa de municipios</a></li>
                <li><a href="../mapa.html">Mapa del sitio</a></li>
              </ul></details></li>
          </ul>
        </div>
      </div>
      <a href="../index.html#municipios">Municipios</a>
      <a href="../index.html#preguntas">Preguntas</a>
      <a href="../index.html#contacto">Contacto</a>
    </nav>
  </header>
  <main class="contenedor ficha" data-ficha data-ref="${escaparAtributo(String(inmueble.ref || ''))}" data-id="${escaparAtributo(idPublico(inmueble.ref))}" data-titulo="${escaparAtributo(String(inmueble.titulo || ''))}">
    <nav class="migas" aria-label="Migas de pan"><a href="../index.html">Inicio</a> &rsaquo; <a href="../catalogo.html">Catálogo</a> &rsaquo; <span>${escaparHtml(inmueble.titulo || '')}</span></nav>
    <div class="ficha-cabeza">
      <p class="ficha-zona">${escaparHtml([...new Set([inmueble.zona, inmueble.municipio].filter(Boolean))].join(', '))}</p>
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
        <section class="ficha-galeria" aria-label="Fotos del inmueble">
          ${fotosInfo.galeria}
        </section>
        <section class="ficha-descripcion" aria-label="Descripción">
          <h2>Descripción</h2>
          <p>${escaparHtml(inmueble.descripcion || '')}</p>
        </section>
      </div>
      <aside class="ficha-lateral">
        <section class="ficha-datos" aria-label="Datos del inmueble">
          <h2>Datos</h2>
          <table class="tabla-datos">
            <tbody>
              <tr><th scope="row">Tipo</th><td>${escaparHtml(textoTipo(inmueble.tipo))}</td></tr>
              <tr><th scope="row">Operación</th><td>${escaparHtml(inmueble.operacion || '')}</td></tr>
              <tr><th scope="row">Habitaciones</th><td>${String(inmueble.habitaciones ?? '')}</td></tr>
              <tr><th scope="row">Baños</th><td>${String(inmueble.banos ?? '')}</td></tr>
              <tr><th scope="row">Metros cuadrados</th><td>${String(inmueble.metros ?? '')}</td></tr>
              <tr><th scope="row">Plantas</th><td>${String(inmueble.plantas ?? '')}</td></tr>
              <tr><th>Precio por m²</th><td>${Number(inmueble.metros) > 0 ? escaparHtml(formatearPrecio(Math.round(Number(inmueble.precio) / Number(inmueble.metros)))) + ' / m²' : '—'}</td></tr>
            </tbody>
          </table>
        </section>
        <section class="ficha-caracteristicas" aria-label="Características">
          <h2>Características</h2>
          ${caractList}
        </section>
        <section class="ficha-contacto" aria-label="Contacto">
          <h2>Contacto</h2>
          <p class="nota-privacidad">Le atiende ${escaparHtml(config.asesor || 'nuestro asesor')}. Zona: ${escaparHtml(inmueble.zona || '')}. No se publica la dirección exacta.</p>
          <a class="btn btn-whatsapp" href="${escaparAtributo(waUrl)}" rel="noopener noreferrer" target="_blank">Consultar por WhatsApp</a>
          <form class="ficha-pedir" id="ficha-pedir" data-whatsapp="${escaparAtributo(String(config.whatsapp || ''))}">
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
    <div class="contenedor pie-cta__caja">
      <div>
        <h2>¿Busca casa o quiere vender la suya?</h2>
        <p>Cuéntenos qué necesita y le enviamos opciones que encajen. Sin compromiso y sin publicar su dirección.</p>
      </div>
      <div class="pie-cta__botones">
        <a class="btn btn-claro" href="https://wa.me/${escaparAtributo(String(config.whatsapp || ''))}">Escribir por WhatsApp</a>
        <a class="btn btn-linea" href="../catalogo.html">Ver inmuebles</a>
      </div>
    </div>
  </div>
  <div class="contenedor pie-cuerpo">
    <div class="pie-columnas">
      <div class="pie-marca-bloque">
        <img class="pie-logo" src="../assets/img/logo.jpg" alt="Casa a la Vista — Inmobiliaria" width="150" height="150">
        <p>Casas y apartamentos en La Habana. Le acompañamos desde la primera visita hasta las llaves.</p>
        <p>Precios en USD. No publicamos la dirección exacta de los inmuebles.</p>
      </div>
      <div>
        <h2>Guía de La Habana</h2>
        <ul class="pie-municipios">
            <li><a href="../catalogo.html?municipio=Arroyo%20Naranjo">Arroyo Naranjo</a></li>
            <li><a href="../catalogo.html?municipio=Boyeros">Boyeros</a></li>
            <li><a href="../catalogo.html?municipio=Centro%20Habana">Centro Habana</a></li>
            <li><a href="../catalogo.html?municipio=Cerro">Cerro</a></li>
            <li><a href="../catalogo.html?municipio=Cotorro">Cotorro</a></li>
            <li><a href="../catalogo.html?municipio=Diez%20de%20Octubre">Diez de Octubre</a></li>
            <li><a href="../catalogo.html?municipio=Guanabacoa">Guanabacoa</a></li>
            <li><a href="../catalogo.html?municipio=Habana%20del%20Este">Habana del Este</a></li>
            <li><a href="../catalogo.html?municipio=Habana%20Vieja">Habana Vieja</a></li>
            <li><a href="../catalogo.html?municipio=La%20Lisa">La Lisa</a></li>
            <li><a href="../catalogo.html?municipio=Marianao">Marianao</a></li>
            <li><a href="../catalogo.html?municipio=Playa">Playa</a></li>
            <li><a href="../catalogo.html?municipio=Plaza%20de%20la%20Revoluci%C3%B3n">Plaza de la Revolución</a></li>
            <li><a href="../catalogo.html?municipio=Regla">Regla</a></li>
            <li><a href="../catalogo.html?municipio=San%20Miguel%20del%20Padr%C3%B3n">San Miguel del Padrón</a></li>
        </ul>
      </div>
      <div>
        <h2>Inmuebles</h2>
        <ul>
          <li><a href="../catalogo.html">Catálogo completo</a></li>
          <li><a href="../catalogo.html?operacion=venta">En venta</a></li>
          <li><a href="../catalogo.html?operacion=alquiler">En alquiler</a></li>
          <li><a href="../catalogo.html?tipo=local">Locales y oficinas</a></li>
          <li><a href="../comparar.html">Comparar inmuebles</a></li>
        </ul>
      </div>
      <div>
        <h2>Contacto</h2>
        <ul>
          <li><a href="https://wa.me/${escaparAtributo(String(config.whatsapp || ''))}">WhatsApp +53 5972 9996</a></li>
          <li><a href="mailto:leynadshadow@gmail.com">leynadshadow@gmail.com</a></li>
          <li>La Habana, Cuba</li>
          <li>Lun a sáb · 9:00 a 18:00</li>
        </ul>
      </div>
    </div>
    <div class="pie-legal">
      <p>&copy; ${new Date().getFullYear()} ${escaparHtml(config.marca?.nombre || 'Inmobiliaria')}</p>
      <p><a href="../legal.html#aviso-legal">Aviso legal</a> · <a href="../legal.html#informacion-legal">Privacidad</a> · <a href="../mapa.html">Mapa del sitio</a> · <a href="../panel/">Acceso clientes</a></p>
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
  const urls = [`${base}/index.html`, `${base}/catalogo.html`];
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

export function aplicarPlantilla(html, { config = {}, datos = [] } = {}) {
  let salida = String(html || '');
  const anio = config.anio || new Date().getFullYear();
  salida = salida.replace(/\{\{marca\.nombre\}\}/g, String(config.marca?.nombre || ''));
  salida = salida.replace(/\{\{marca\.color\}\}/g, String(config.marca?.color || ''));
  salida = salida.replace(/\{\{whatsapp\}\}/g, String(config.whatsapp || ''));
  salida = salida.replace(/\{\{anio\}\}/g, String(anio));
  const datosJson = escapeJS(JSON.stringify(datos));
  salida = salida.replace('<!--DATOS-->', `<script>window.INMUEBLES = ${datosJson};</script>`);
  return salida;
}