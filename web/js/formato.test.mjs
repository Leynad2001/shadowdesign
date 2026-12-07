// web/js/formato.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatearPrecio, normalizar, slugDe, coincide } from './formato.mjs';

const venta = { ref: 'REF-004', titulo: 'Casa de dos plantas en Vedado', tipo: 'casa',
  operacion: 'venta', precio: 45000, zona: 'Vedado', caracteristicas: ['patio', 'parqueo'] };
const alquiler = { ...venta, ref: 'REF-009', operacion: 'alquiler', precio: 350, zona: 'Miramar' };

test('el precio se muestra siempre en USD con miles separados', () => {
  assert.equal(formatearPrecio(45000), 'USD 45 000');
  assert.equal(formatearPrecio(350), 'USD 350');
  assert.equal(formatearPrecio(180000), 'USD 180 000');
});

test('normalizar quita tildes y mayúsculas', () => {
  assert.equal(normalizar('  CienfueGOS '), 'cienfuegos');
  assert.equal(normalizar('Plaza de la Revolución'), 'plaza de la revolucion');
});

test('el slug es estable y lleva la referencia', () => {
  assert.equal(slugDe(venta), 'casa-de-dos-plantas-en-vedado-ref-004');
});

test('la zona coincide con tildes y mayúsculas distintas', () => {
  assert.equal(coincide(venta, { zona: 'vedado' }), true);
  assert.equal(coincide(venta, { zona: 'VEDADO' }), true);
  assert.equal(coincide(venta, { zona: 'MIRAMAR' }), false);
});

test('el rango de precio respeta la operación', () => {
  assert.equal(coincide(alquiler, { operacion: 'alquiler', precioMax: 500 }), true);
  assert.equal(coincide(alquiler, { operacion: 'venta', precioMax: 500 }), false);
  assert.equal(coincide(venta, { precioMin: 40000, precioMax: 50000 }), true);
  assert.equal(coincide(venta, { precioMax: 40000 }), false);
});

test('las características se exigen todas', () => {
  assert.equal(coincide(venta, { caracteristicas: ['patio'] }), true);
  assert.equal(coincide(venta, { caracteristicas: ['patio', 'terraza'] }), false);
});

test('una lista vacía en zona, tipo u operación no filtra', () => {
  assert.equal(coincide(venta, { zona: [] }), true);
  assert.equal(coincide(venta, { tipo: [] }), true);
  assert.equal(coincide(venta, { operacion: [] }), true);
});

test('un rango de precio vacío no filtra', () => {
  assert.equal(coincide(venta, { precioMin: '', precioMax: '' }), true);
});

test('un inmueble sin precio no pasa un filtro de precio', () => {
  assert.equal(coincide({ ...venta, precio: undefined }, { precioMax: 50000 }), false);
});

test('el slug sin referencia no termina en guión', () => {
  assert.equal(slugDe({ titulo: 'Solo título' }), 'solo-titulo');
});
