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

test('destacar en portada ya no es obligatorio; solo cuenta masBuscada', () => {
  const sinDestacado = { ...base };
  delete sinDestacado.destacado;
  assert.deepEqual(validarInmueble(sinDestacado), []);
  assert.match(validarInmueble({ ...base, masBuscada: 'si' }).join(' '), /masBuscada/);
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

test('la electricidad admite circuito priorizado como una de sus opciones', () => {
  assert.deepEqual(validarInmueble({ ...base, electricidad: 'priorizado' }), []);
  assert.match(
    validarInmueble({ ...base, electricidad: 'a-veces' }).join(' '),
    /electricidad debe ser uno de: estable, frecuentes, constantes, priorizado/
  );
});

test('todo inmueble de ejemplo debe estar marcado como demo', () => {
  assert.match(validarCatalogo([{ ...base, demo: false }], { demo: true }).join(' '), /demo/);
});

test('los campos opcionales de la ficha se validan', () => {
  assert.deepEqual(validarInmueble({ ...base,
    anioConstruccion: 1950, documentos: 'Propiedad', formaPago: 'Efectivo',
    negociable: true, video: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    plano: 'https://ejemplo.test/plano.pdf' }), []);
  assert.match(validarInmueble({ ...base, anioConstruccion: 1400 }).join(' '), /año de construcción/);
  assert.match(validarInmueble({ ...base, anioConstruccion: '1950' }).join(' '), /año de construcción/);
  assert.match(validarInmueble({ ...base, documentos: 123 }).join(' '), /documentos/);
  assert.match(validarInmueble({ ...base, negociable: 'si' }).join(' '), /negociable/);
  assert.match(validarInmueble({ ...base, video: 'javascript:alert(1)' }).join(' '), /video/);
  assert.match(validarInmueble({ ...base, plano: 'ftp://ejemplo.test/plano.pdf' }).join(' '), /plano/);
  assert.deepEqual(validarInmueble({ ...base, anioConstruccion: null, video: '', plano: null }), []);
});
