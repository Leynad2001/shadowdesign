import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarPlantilla, fichaHTML, robotsTXT, sitemapXML } from './render.mjs';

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

test('un inmueble de demostración se anuncia como demostración', () => {
  assert.match(fichaHTML(casa, config), /demostraci/i);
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
  assert.match(html, /Foto de demostración/);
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
