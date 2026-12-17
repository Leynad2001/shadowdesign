import test from 'node:test';
import assert from 'node:assert/strict';
import { tarjetaHTML } from './tarjeta.mjs';

const casa = {
  ref: 'REF-001', titulo: 'Casa en Vedado', tipo: 'casa', operacion: 'venta', precio: 45000,
  zona: 'Vedado', municipio: 'Plaza de la Revolución', habitaciones: 3, banos: 2, metros: 120,
  caracteristicas: [], fotos: [], estado: 'disponible'
};

test('la tarjeta muestra precio en USD y enlaza a su ficha', () => {
  const html = tarjetaHTML(casa);
  assert.match(html, /USD 45 000/);
  assert.match(html, /href="\.\/inmueble\/casa-en-vedado-ref-001\.html"/);
  assert.match(html, /3 cuartos/);
  assert.match(html, /120 m²/);
});

test('sin fotos pinta el marcador de demostración', () => {
  const html = tarjetaHTML(casa);
  assert.match(html, /foto-vacia/);
  assert.match(html, /Foto de demostración/);
  assert.doesNotMatch(html, /<img/);
});

test('el alquiler se muestra por mes', () => {
  const html = tarjetaHTML({ ...casa, operacion: 'alquiler', precio: 350 });
  assert.match(html, /USD 350/);
  assert.match(html, /\/mes/);
});

test('un título con HTML no rompe el marcado', () => {
  const html = tarjetaHTML({ ...casa, titulo: '<script>alert(1)</script>' });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('el reservado lleva su etiqueta', () => {
  assert.match(tarjetaHTML({ ...casa, estado: 'reservado' }), /etiqueta--reservado/);
  assert.doesNotMatch(tarjetaHTML(casa), /etiqueta--reservado/);
});

test('con número de WhatsApp la tarjeta lleva botón directo con el ID', () => {
  const html = tarjetaHTML(casa, { whatsapp: '5350000000' });
  assert.match(html, /class="tarjeta__whatsapp"/);
  assert.match(html, /href="https:\/\/wa\.me\/5350000000\?text=/);
  assert.match(html, /ID%20001/);
  assert.match(html, /Casa%20en%20Vedado/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /aria-label="Preguntar por WhatsApp por Casa en Vedado \(ID 001\)"/);
  assert.match(html, /title="Preguntar por WhatsApp"/);
  assert.doesNotMatch(html, /<span>Preguntar por WhatsApp<\/span>/);
  // El botón no puede quedar dentro del enlace a la ficha.
  const cuerpo = html.slice(html.indexOf('tarjeta__cuerpo'), html.indexOf('</a>', html.indexOf('tarjeta__cuerpo')));
  // El botón va dentro de la foto (esquina inferior derecha), no en el cuerpo.
  const media = html.slice(html.indexOf('tarjeta__media'), html.indexOf('tarjeta__cuerpo'));
  assert.match(media, /class="tarjeta__whatsapp"/);
  assert.doesNotMatch(cuerpo, /wa\.me/);
});

test('sin WhatsApp no se pinta el botón', () => {
  assert.doesNotMatch(tarjetaHTML(casa), /tarjeta__whatsapp/);
  assert.doesNotMatch(tarjetaHTML(casa, { whatsapp: '' }), /tarjeta__whatsapp/);
});

test('el botón de WhatsApp escapa el título en el aria-label', () => {
  const html = tarjetaHTML({ ...casa, titulo: 'Casa "grande" & <bonita>' }, { whatsapp: '5350000000' });
  assert.doesNotMatch(html, /<bonita>/);
  assert.match(html, /&lt;bonita&gt;/);
});

test('un inmueble sin precio no se anuncia como USD 0', () => {
  const html = tarjetaHTML({ ...casa, precio: undefined });
  assert.doesNotMatch(html, /USD 0/);
  assert.match(html, /Precio a consultar/);
});
