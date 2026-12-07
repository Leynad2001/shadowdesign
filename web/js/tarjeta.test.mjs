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

test('un inmueble sin precio no se anuncia como USD 0', () => {
  const html = tarjetaHTML({ ...casa, precio: undefined });
  assert.doesNotMatch(html, /USD 0/);
  assert.match(html, /Precio a consultar/);
});
