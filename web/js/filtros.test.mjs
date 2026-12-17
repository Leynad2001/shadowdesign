import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aplicar,
  leerFiltros,
  escribirFiltros,
  zonasDisponibles,
  caracteristicasDisponibles
} from './filtros.mjs';

const lista = [
  {
    ref: 'REF-001', titulo: 'Casa Vedado', tipo: 'casa', operacion: 'venta', precio: 45000,
    zona: 'Vedado', caracteristicas: ['patio', 'parqueo'], estado: 'disponible'
  },
  {
    ref: 'REF-002', titulo: 'Apartamento Miramar', tipo: 'apartamento', operacion: 'alquiler',
    precio: 350, zona: 'Miramar', caracteristicas: ['terraza'], estado: 'disponible'
  },
  {
    ref: 'REF-003', titulo: 'Casa Centro', tipo: 'casa', operacion: 'venta', precio: 30000,
    zona: 'Centro Habana', caracteristicas: ['terraza'], estado: 'vendido'
  }
];

test('el catálogo nunca muestra vendidos', () => {
  assert.deepEqual(aplicar(lista, {}).map((i) => i.ref), ['REF-001', 'REF-002']);
});

test('filtra por zona sin importar tildes ni mayúsculas', () => {
  assert.deepEqual(aplicar(lista, { zona: 'VEDADO' }).map((i) => i.ref), ['REF-001']);
});

test('sin resultados devuelve lista vacía', () => {
  assert.deepEqual(aplicar(lista, { zona: 'Cienfuegos' }), []);
});

test('una zona que solo tiene inmuebles vendidos no se ofrece como filtro', () => {
  assert.deepEqual(zonasDisponibles(lista), ['Miramar', 'Vedado']);
});

test('la URL guarda y devuelve los filtros', () => {
  const f = leerFiltros('?zona=vedado&tipo=casa&operacion=venta&min=40000&max=50000&c=patio');
  assert.equal(f.zona, 'vedado');
  assert.equal(f.precioMin, 40000);
  assert.equal(f.precioMax, 50000);
  assert.deepEqual(f.caracteristicas, ['patio']);
  assert.equal(
    escribirFiltros(f),
    'zona=vedado&tipo=casa&operacion=venta&min=40000&max=50000&c=patio'
  );
});

test('sin filtros la URL queda vacía', () => {
  assert.equal(escribirFiltros(leerFiltros('')), '');
});

test('una URL con la característica repetida se lee entera', () => {
  const f = leerFiltros('?c=patio&c=terraza');
  assert.deepEqual(f.caracteristicas, ['patio', 'terraza']);
});

test('las características se ofrecen sin repetir y solo de inmuebles disponibles', () => {
  assert.deepEqual(caracteristicasDisponibles(lista), ['parqueo', 'patio', 'terraza']);
});

test('un inmueble sin zona no rompe los filtros', () => {
  assert.deepEqual(zonasDisponibles([{ ref: 'REF-009', estado: 'disponible' }]), []);
  assert.deepEqual(aplicar(null, {}), []);
});

const conServicios = [
  { ref: 'REF-101', estado: 'disponible', gasCalle: true, telefonoFijo: true, cisterna: true, electricidad: 'estable' },
  { ref: 'REF-102', estado: 'disponible', gasCalle: false, telefonoFijo: true, cisterna: false, electricidad: 'constantes' },
  { ref: 'REF-103', estado: 'disponible' },
  { ref: 'REF-104', estado: 'disponible', electricidad: 'priorizado' }
];

test('filtra por gas, teléfono y cisterna', () => {
  assert.deepEqual(aplicar(conServicios, { gas: true }).map((i) => i.ref), ['REF-101']);
  assert.deepEqual(aplicar(conServicios, { telefono: true, cisterna: true }).map((i) => i.ref), ['REF-101']);
  assert.deepEqual(aplicar(conServicios, { telefono: true }).map((i) => i.ref), ['REF-101', 'REF-102']);
});

test('filtra por electricidad de la zona, incluido circuito priorizado', () => {
  assert.deepEqual(aplicar(conServicios, { electricidad: 'constantes' }).map((i) => i.ref), ['REF-102']);
  assert.deepEqual(aplicar(conServicios, { electricidad: 'frecuentes' }), []);
  assert.deepEqual(aplicar(conServicios, { electricidad: 'priorizado' }).map((i) => i.ref), ['REF-104']);
});

test('el circuito priorizado viaja en la URL como elec=priorizado', () => {
  assert.equal(leerFiltros('?elec=priorizado').electricidad, 'priorizado');
  assert.equal(escribirFiltros({ electricidad: 'priorizado' }), 'elec=priorizado');
});

test('la URL guarda y devuelve los servicios', () => {
  const f = leerFiltros('?gas=1&tel=1&elec=estable');
  assert.equal(f.gas, true);
  assert.equal(f.telefono, true);
  assert.equal(f.cisterna, false);
  assert.equal(f.electricidad, 'estable');
  assert.equal(escribirFiltros(f), 'gas=1&tel=1&elec=estable');
});

test('una electricidad inventada se ignora', () => {
  assert.equal(leerFiltros('?elec=a-veces').electricidad, '');
});

test('el filtro de favoritos viaja en la URL y se lee', () => {
  assert.equal(leerFiltros('?favoritos=1').favoritos, true);
  assert.equal(leerFiltros('').favoritos, false);
  assert.equal(escribirFiltros({ favoritos: true }), 'favoritos=1');
  assert.equal(escribirFiltros({ municipio: 'Vedado', favoritos: true }), 'municipio=Vedado&favoritos=1');
  assert.equal(escribirFiltros({ favoritos: false }), '');
});
