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
