import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarPlantilla, cintaNuevos, fichaHTML, robotsTXT, sitemapXML } from './render.mjs';

const config = { marca: { nombre: 'Inmobiliaria', color: '#1F3A5F' },
  sitio: 'https://ejemplo.test/inmobiliaria', whatsapp: '5359729996' };
const casa = { ref: 'REF-004', titulo: 'Casa en Vedado', tipo: 'casa', operacion: 'venta',
  precio: 45000, zona: 'Vedado', habitaciones: 3, banos: 2, metros: 120, plantas: 2,
  caracteristicas: ['patio', 'parqueo'], descripcion: 'Casa amplia.', fotos: ['01.jpg'],
  destacado: true, estado: 'disponible', asesor: 'Daniel', demo: true };

test('la ficha muestra título, precio en USD y referencia', () => {
  const html = fichaHTML(casa, config);
  assert.match(html, /Casa en Vedado/);
  assert.match(html, /USD 45 000/);
  assert.match(html, /REF-004/);
});

test('la ficha enlaza a WhatsApp con la referencia y el título', () => {
  const html = fichaHTML(casa, config);
  assert.match(html, /https:\/\/wa\.me\/5359729996\?text=/);
  assert.match(decodeURIComponent(html), /REF-004/);
  assert.match(decodeURIComponent(html), /Casa en Vedado/);
});

test('Open Graph lleva URL absoluta y foto', () => {
  const html = fichaHTML(casa, config);
  assert.match(html, /property="og:url" content="https:\/\/ejemplo\.test\/inmobiliaria\/inmueble\//);
  assert.match(html, /property="og:image" content="https:\/\/ejemplo\.test\/inmobiliaria\/fotos\/REF-004\/01-640\.jpg"/);
});

test('una ficha de ejemplo no muestra avisos de demostración', () => {
  assert.doesNotMatch(fichaHTML(casa, config), /demostraci|ficticio/i);
});

test('el sitemap excluye vendidos e incluye reservados', () => {
  const xml = sitemapXML([casa, { ...casa, ref: 'REF-005', estado: 'vendido' },
    { ...casa, ref: 'REF-006', estado: 'reservado' }], config);
  assert.match(xml, /REF-004|ref-004/);
  assert.doesNotMatch(xml, /ref-005/);
  assert.match(xml, /ref-006/);
});

test('sin fotos no hay og:image ni img, pero sí un marcador accesible', () => {
  const html = fichaHTML({ ...casa, fotos: [] }, config);
  assert.doesNotMatch(html, /og:image/);
  assert.doesNotMatch(html, /<img[^>]+src="[^"]*fotos\//i);
  assert.match(html, /class="foto-vacia"/);
  assert.match(html, /Sin foto/);
  assert.match(html, /Casa/);
});

test('la plantilla inyecta tokens y el JSON de inmuebles sin cerrar el script', () => {
  const html = aplicarPlantilla(
    '<html lang="es"><head><title>{{marca.nombre}} {{anio}}</title></head>' +
    '<body style="--marca:{{marca.color}}" data-wa="{{whatsapp}}"><!--DATOS--></body></html>',
    { config: { ...config, anio: 2026 }, datos: [{ ref: 'REF-004', descripcion: '</script>' }] }
  );
  assert.match(html, /<title>Inmobiliaria 2026<\/title>/);
  assert.match(html, /--marca:#1F3A5F/);
  assert.match(html, /data-wa="5359729996"/);
  assert.match(html, /window\.INMUEBLES = \[/);
  assert.doesNotMatch(html, /<\/script>\s*<\/script>/);
  assert.match(html, /<\\\/script>/);
});

test('robots.txt prohíbe el panel', () => {
  assert.match(robotsTXT(), /Disallow: \/panel\//);
});

test('la ficha muestra los datos opcionales y el multimedia', () => {
  const html = fichaHTML({ ...casa, anioConstruccion: 1950, documentos: 'Propiedad',
    formaPago: 'Efectivo', negociable: true,
    video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    plano: 'https://ejemplo.test/plano.pdf' }, config);
  assert.match(html, /Año de construcción<\/th><td>1950/);
  assert.match(html, /Documentos<\/th><td>Propiedad/);
  assert.match(html, /Forma de pago<\/th><td>Efectivo/);
  assert.match(html, /Negociable<\/th><td>Sí/);
  assert.match(html, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
  assert.match(html, /href="https:\/\/ejemplo\.test\/plano\.pdf"/);
  assert.match(html, /class="ficha-multimedia"/);
  assert.doesNotMatch(fichaHTML(casa, config), /class="ficha-multimedia"/);
});

test('la ficha resalta la electricidad y admite circuito priorizado', () => {
  const html = fichaHTML({ ...casa, electricidad: 'priorizado' }, config);
  assert.match(html, /class="ficha-electricidad ficha-electricidad--priorizado ficha-electricidad--si"/);
  assert.match(html, /Electricidad en la zona<\/span><strong class="ficha-electricidad__valor">Circuito priorizado<\/strong>/);
  assert.match(html, /Zona con prioridad de corriente ante los apagones\./);
  const alerta = fichaHTML({ ...casa, electricidad: 'constantes' }, config);
  assert.match(alerta, /class="ficha-electricidad ficha-electricidad--constantes ficha-electricidad--alerta"/);
  assert.match(alerta, /Apagones constantes/);
});

test('la ficha incluye JSON-LD de RealEstateListing válido', () => {
  const html = fichaHTML(casa, config);
  const bloque = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(bloque);
  const datos = JSON.parse(bloque[1]);
  assert.equal(datos['@type'], 'RealEstateListing');
  assert.equal(datos.offers.priceCurrency, 'USD');
  assert.equal(datos.offers.price, 45000);
  assert.equal(datos.address.addressLocality, 'La Habana');
  assert.equal(datos.identifier, 'REF-004');
  assert.equal(datos.provider.telephone, '+5359729996');
});

test('la tarjeta del asesor usa el del inmueble y si falta el de la agencia', () => {
  const conInmueble = fichaHTML(casa, { ...config, asesor: 'Daniel Pérez', asesorFoto: 'https://ejemplo.test/daniel.jpg' });
  assert.match(conInmueble, /class="ficha-asesor"/);
  assert.match(conInmueble, /Le atiende/);
  assert.match(conInmueble, /<strong class="ficha-asesor__nombre">Daniel<\/strong>/);
  assert.match(conInmueble, /class="ficha-asesor__iniciales"[^>]*>D</);
  assert.doesNotMatch(conInmueble, /ficha-asesor__foto/);
  const sinInmueble = fichaHTML({ ...casa, asesor: '' }, { ...config, asesor: 'Daniel Pérez', asesorFoto: 'https://ejemplo.test/daniel.jpg' });
  assert.match(sinInmueble, /Daniel Pérez/);
  assert.match(sinInmueble, /class="ficha-asesor__foto" src="https:\/\/ejemplo\.test\/daniel\.jpg"/);
  const sinFoto = fichaHTML({ ...casa, asesor: '' }, { ...config, asesor: 'Daniel Pérez' });
  assert.match(sinFoto, /class="ficha-asesor__iniciales"[^>]*>DP</);
});

test('la plantilla inyecta el JSON-LD de la organización en la portada', () => {
  const html = aplicarPlantilla('<html><head><!--JSONLD--></head><body></body></html>', { config });
  const bloque = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(bloque);
  const datos = JSON.parse(bloque[1]);
  assert.equal(datos['@type'], 'RealEstateAgent');
  assert.equal(datos.name, 'Inmobiliaria');
  assert.equal(datos.telephone, '+5359729996');
  assert.equal(datos.url, 'https://ejemplo.test/inmobiliaria/');
});

test('la cinta repite el mensaje en seis grupos iguales y oculta los enlaces repetidos', () => {
  const html = cintaNuevos([{ municipio: 'Vedado', estado: 'disponible', alta: '2026-12-10' }, { municipio: 'Miramar', estado: 'disponible', alta: '2026-12-09' }]);
  assert.match(html, /--cinta-grupos: 6/);
  assert.equal((html.match(/class="cinta__grupo"/g) || []).length, 6);
  assert.equal((html.match(/aria-hidden="true"><span class="barra-superior__texto">/g) || []).length, 5);
  // Cada grupo oculto repite los tres enlaces (dos municipios y el catálogo) fuera del tabulador.
  assert.equal((html.match(/tabindex="-1"/g) || []).length, 15);
  assert.match(html, /Nuevas propiedades en <a href="catalogo\.html\?municipio=Vedado">Vedado<\/a> y <a href="catalogo\.html\?municipio=Miramar">Miramar<\/a>/);
});

test('la ficha precarga las fuentes en el head y trae el enlace de sesión en la cabecera', () => {
  const html = fichaHTML(casa, config);
  assert.equal((html.match(/rel="preload"/g) || []).length, 6);
  assert.match(html, /<link rel="preload" href="\.\.\/assets\/fuentes\/montserrat-700\.woff2" as="font" type="font\/woff2" crossorigin>/);
  assert.match(html, /<link rel="preload" href="\.\.\/assets\/fuentes\/dancing-600\.woff2" as="font" type="font\/woff2" crossorigin>/);
  assert.equal((html.match(/class="cuenta-nav"/g) || []).length, 1);
  assert.match(html, /<div class="cuenta-nav"><a class="cuenta-nav__entrar" href="\.\.\/cuenta\.html\?entrar=1">/);
  assert.match(html, /Iniciar sesión<\/span><\/a><\/div>\s*<\/nav>/);
});
