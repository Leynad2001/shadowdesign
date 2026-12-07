// herramientas/lib/modelo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { validarInmueble, validarCatalogo } from './modelo.mjs';

const base = {
  ref: 'REF-001', titulo: 'Casa en Vedado', tipo: 'casa', operacion: 'venta',
  precio: 45000, zona: 'Vedado', municipio: 'Plaza de la Revolución',
  habitaciones: 3, banos: 2, metros: 120, plantas: 1,
  caracteristicas: ['patio'], descripcion: 'Casa de demostración.',
  fotos: ['01.jpg'], destacado: true, estado: 'disponible', asesor: 'Daniel', demo: true
};

test('un inmueble completo no da errores', () => {
  assert.deepEqual(validarInmueble(base), []);
});

test('falta la referencia', () => {
  assert.match(validarInmueble({ ...base, ref: '' }).join(' '), /ref/);
});

test('precio debe ser mayor que cero y en USD', () => {
  assert.match(validarInmueble({ ...base, precio: 0 }).join(' '), /precio/);
  assert.match(validarInmueble({ ...base, precio: '45000' }).join(' '), /precio/);
});

test('estado desconocido se rechaza y vendido se acepta', () => {
  assert.match(validarInmueble({ ...base, estado: 'alquilado' }).join(' '), /estado/);
  assert.deepEqual(validarInmueble({ ...base, estado: 'vendido' }), []);
});

test('referencias duplicadas se detectan en el catálogo', () => {
  const errores = validarCatalogo([base, { ...base, titulo: 'Otra casa' }]);
  assert.match(errores.join(' '), /duplicada/i);
});

test('todo inmueble de ejemplo debe estar marcado como demo', () => {
  assert.match(validarCatalogo([{ ...base, demo: false }], { demo: true }).join(' '), /demo/);
});
