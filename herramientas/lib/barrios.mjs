// Páginas por barrio: una página estática por zona con inmuebles publicados.
import { MUNICIPIOS } from '../../web/js/mapa-datos.mjs';
import { escaparAtributo, escaparHtml } from '../../web/js/html.mjs';
import { normalizar, slugBarrio } from '../../web/js/formato.mjs';
import { tarjetaHTML } from '../../web/js/tarjeta.mjs';

export { slugBarrio };

const INTROS = {
  vedado: 'Avenidas amplias, edificios de mediados del siglo XX, la Rampa y el Malecón. El Vedado mezcla vida de barrio con oficinas, cafés y embajadas, y es la zona más buscada por quien quiere caminar y no depender del carro.',
  miramar: 'Casas con jardín, avenidas arboladas y embajadas. Miramar es la cara residencial de Playa: calles tranquilas, cerca del mar y de los principales restaurantes de la ciudad.',
  'centro-habana': 'Calles estrechas, edificios altos y vida en la calle. Centro Habana es el barrio más denso de La Habana, a un paso del Malecón y de La Habana Vieja.',
  cerro: 'Barrio de casas bajas y patios, con avenidas que conectan rápido con el centro. Los precios suelen ser más contenidos que en el Vedado y el ambiente es de barrio tranquilo.',
  playa: 'Del Malecón hacia el oeste: avenidas amplias, edificios modernos y acceso rápido a la playa. Playa mezcla residencias, oficinas y hoteles.',
  'habana-del-este': 'Al otro lado de la bahía: casas con patio, urbanizaciones junto al mar y el este de la ciudad. Más espacio y tranquilidad a cambio de algo más de distancia del centro.'
};

export function introDe(nombre) {
  return INTROS[slugBarrio(nombre)]
    || `Inmuebles en venta y alquiler en ${nombre}, La Habana. Precios en USD, fotos y datos claros, y atención directa por WhatsApp.`;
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

function tarjetasDe(inmuebles = []) {
  return inmuebles
    .map((inmueble) => tarjetaHTML(inmueble, { base: '../' }))
    .join('\n');
}

function otrosBarrios(barrios, actual) {
  return barrios
    .filter((b) => b.slug !== actual.slug)
    .map((b) => `<a class="barrio-chip" href="./${escaparAtributo(b.slug)}.html"><span>${escaparHtml(b.nombre)}</span><em>${b.total}</em></a>`)
    .join('');
}

function enlacesMunicipios() {
  return MUNICIPIOS
    .map((m) => `<li><a href="../catalogo.html?municipio=${encodeURIComponent(m.nombre)}">${escaparHtml(m.nombre)}</a></li>`)
    .join('');
}

export function paginaBarrio({ barrio, barrios = [], config = {} }) {
  const base = String(config.sitio || '').replace(/\/+$/, '');
  const url = `${base}/barrio/${barrio.slug}.html`;
  const descripcion = `${barrio.total} ${barrio.total === 1 ? 'inmueble' : 'inmuebles'} en ${barrio.nombre}, La Habana. Casas y apartamentos en venta y alquiler, precios en USD.`;
  const intro = introDe(barrio.nombre);
  const whatsapp = String(config.whatsapp || '');
  const anio = new Date().getFullYear();
  const marca = String(config.marca?.nombre || 'Casa a la Vista');
  const tarjetas = tarjetasDe(barrio.inmuebles);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Inmuebles en ${escaparHtml(barrio.nombre)} — venta y alquiler | ${escaparHtml(marca)}</title>
  <meta name="description" content="${escaparAtributo(descripcion)}">
  <meta name="robots" content="index,follow">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Inmuebles en ${escaparAtributo(barrio.nombre)} | ${escaparAtributo(marca)}">
  <meta property="og:description" content="${escaparAtributo(descripcion)}">
  <meta property="og:url" content="${escaparAtributo(url)}">
  <link rel="canonical" href="${escaparAtributo(url)}">
  <link rel="icon" type="image/jpeg" href="../assets/img/logo.jpg">
  <link rel="stylesheet" href="../assets/css/estilos.css">
  <link rel="stylesheet" href="../assets/css/tema.css">
  <link rel="manifest" href="../manifest.json">
  <meta name="theme-color" content="#106a91">
</head>
<body>

  <div class="barra-superior">
    <div class="contenedor">
      <span>Venta y alquiler en La Habana · Precios en USD</span>
      <nav aria-label="Accesos rápidos">
        <a href="../catalogo.html">Ver inmuebles</a>
        <a href="../index.html#contacto">Contacto</a>
      </nav>
    </div>
  </div>

  <header class="sitio-cabecera">
    <a class="marca" href="../index.html">
      <img class="marca__logo" src="../assets/img/logo.jpg" alt="${escaparAtributo(marca)} — Inmobiliaria" width="150" height="150">
    </a>
    <nav class="cabecera-nav" aria-label="Principal">
      <a href="../index.html">Inicio</a>
      <a href="../catalogo.html">Inmuebles</a>
      <a href="../index.html#barrios">Barrios</a>
      <a href="../index.html#preguntas">Preguntas</a>
      <a href="../index.html#contacto">Contacto</a>
    </nav>
  </header>

  <main>
    <nav class="migas contenedor" aria-label="Ruta">
      <a href="../index.html">Inicio</a> <span aria-hidden="true">/</span>
      <a href="../index.html#barrios">Barrios</a> <span aria-hidden="true">/</span>
      <span aria-current="page">${escaparHtml(barrio.nombre)}</span>
    </nav>

    <section class="barrio-hero">
      <div class="contenedor">
        <p class="antetitulo">Inmuebles por barrio</p>
        <h1>${escaparHtml(barrio.nombre)}</h1>
        <p class="barrio-hero__intro">${escaparHtml(intro)}</p>
        <p class="barrio-hero__cuenta">${barrio.total} ${barrio.total === 1 ? 'inmueble publicado' : 'inmuebles publicados'} · <a href="../catalogo.html?zona=${encodeURIComponent(barrio.nombre)}">ver en el catálogo</a></p>
      </div>
    </section>

    <section class="banda contenedor" aria-labelledby="titulo-barrio">
      <div class="titulo-seccion">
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
        <div class="titulo-seccion">
          <div>
            <p class="antetitulo">Seguir mirando</p>
            <h2 id="titulo-otros">Otros barrios</h2>
          </div>
        </div>
        <div class="barrios-chips">${otrosBarrios(barrios, barrio)}</div>
      </div>
    </section>
  </main>

  <div class="franja-imagen" aria-hidden="true">
    <img class="franja-imagen__foto" src="../assets/img/franja.jpg" alt="" width="1600" height="600" loading="lazy" decoding="async">
    <span class="franja-imagen__velo"></span>
  </div>

  <footer class="sitio-pie" id="contacto">
    <div class="pie-cta">
      <div class="contenedor pie-cta__caja">
        <div>
          <h2>¿Busca casa en ${escaparHtml(barrio.nombre)}?</h2>
          <p>Cuéntenos qué necesita y le enviamos opciones que encajen. Sin compromiso y sin publicar su dirección.</p>
        </div>
        <div class="pie-cta__botones">
          <a class="btn btn-claro" href="https://wa.me/${escaparAtributo(whatsapp)}">Escribir por WhatsApp</a>
          <a class="btn btn-linea" href="../catalogo.html">Ver inmuebles</a>
        </div>
      </div>
    </div>
    <div class="contenedor pie-cuerpo">
      <div class="pie-columnas">
        <div class="pie-marca-bloque">
          <img class="pie-logo" src="../assets/img/logo.jpg" alt="${escaparAtributo(marca)} — Inmobiliaria" width="150" height="150">
          <p>Casas y apartamentos en La Habana. Le acompañamos desde la primera visita hasta las llaves.</p>
          <p>Precios en USD. No publicamos la dirección exacta de los inmuebles.</p>
        </div>
        <div>
          <h2>Guía de La Habana</h2>
          <ul class="pie-municipios">${enlacesMunicipios()}</ul>
        </div>
        <div>
          <h2>Inmuebles</h2>
          <ul>
            <li><a href="../catalogo.html">Catálogo completo</a></li>
            <li><a href="../catalogo.html?operacion=venta">En venta</a></li>
            <li><a href="../catalogo.html?operacion=alquiler">En alquiler</a></li>
            <li><a href="../comparar.html">Comparar inmuebles</a></li>
          </ul>
        </div>
        <div>
          <h2>Contacto</h2>
          <ul>
            <li><a href="https://wa.me/${escaparAtributo(whatsapp)}">WhatsApp +53 5972 9996</a></li>
            <li><a href="mailto:leynadshadow@gmail.com">leynadshadow@gmail.com</a></li>
            <li>La Habana, Cuba</li>
            <li>Lun a sáb · 9:00 a 18:00</li>
          </ul>
        </div>
      </div>
      <div class="pie-legal">
        <p>&copy; ${anio} ${escaparHtml(marca)}</p>
        <p><a href="../legal.html#aviso-legal">Aviso legal</a> · <a href="../legal.html#informacion-legal">Privacidad</a> · <a href="../mapa.html">Mapa del sitio</a> · <a href="../panel/">Acceso clientes</a></p>
      </div>
    </div>
  </footer>

  <script type="module" src="../assets/js/nav.mjs"></script>
</body>
</html>`;
}
